//! Temporary ViceMeridian companion for a windowed or borderless game.
//! Only the foreground window's executable path and rectangle are queried.
use super::{preview, resolve_game_exe, SharedApp};
use std::{
    path::Path,
    sync::{
        atomic::{AtomicU8, Ordering},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};
use tauri::{Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Modifiers, Shortcut};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HWND, RECT},
    System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    },
    UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowRect, GetWindowThreadProcessId, IsIconic, SetForegroundWindow,
    },
};

static KEY: AtomicU8 = AtomicU8::new(0);
static SAVED: Mutex<Option<View>> = Mutex::new(None);
struct View {
    game: usize,
    pos: PhysicalPosition<i32>,
    size: PhysicalSize<u32>,
    minimized: bool,
    hidden: bool,
    maximized: bool,
    top: bool,
    decorated: bool,
}

fn matches_exe(game: usize, exe: &Path) -> bool {
    if game == 0 || !exe.is_absolute() {
        return false;
    }
    let mut pid = 0;
    unsafe {
        GetWindowThreadProcessId(game as HWND, &mut pid);
        if pid == 0 || pid == std::process::id() {
            return false;
        }
        let proc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if proc.is_null() {
            return false;
        }
        let mut path = [0u16; 1024];
        let mut len = path.len() as u32;
        let ok = QueryFullProcessImageNameW(proc, 0, path.as_mut_ptr(), &mut len);
        CloseHandle(proc);
        ok != 0
            && String::from_utf16_lossy(&path[..len as usize])
                .eq_ignore_ascii_case(&exe.to_string_lossy())
    }
}

fn game_matches(game: usize, shared: &SharedApp) -> bool {
    let Ok(dir) = shared.vise_dir.lock().map(|d| d.clone()) else {
        return false;
    };
    resolve_game_exe(&shared.app_data_dir, &dir).is_some_and(|exe| matches_exe(game, &exe))
}
fn foreground() -> usize {
    unsafe { GetForegroundWindow() as usize }
}
fn bounds(game: usize) -> Option<RECT> {
    let mut r = RECT::default();
    unsafe {
        if IsIconic(game as HWND) != 0 || GetWindowRect(game as HWND, &mut r) == 0 {
            return None;
        }
    }
    (r.right - r.left >= 360 && r.bottom - r.top >= 300).then_some(r)
}

fn binding(s: &str) -> Option<u8> {
    match s.as_bytes() {
        [] => Some(0),
        [c] if c.is_ascii_uppercase() => Some(*c),
        _ => None,
    }
}
#[tauri::command]
pub fn pause_binding(key: String) -> Result<(), String> {
    let k = binding(&key).ok_or("Alt + A…Z")?;
    KEY.store(if preview() { 0 } else { k }, Ordering::Relaxed);
    Ok(())
}

pub fn shortcut(app: &tauri::AppHandle, sc: &Shortcut) -> bool {
    if sc.mods == Modifiers::ALT {
        if KEY.load(Ordering::Relaxed) != 0 {
            let _ = app.emit("vm-pause-map", "toggle");
        }
        return true;
    }
    // On the UI thread a layout change can be waiting for window events.
    let Ok(view) = SAVED.try_lock() else {
        return true;
    };
    if view.is_some() {
        drop(view);
        let _ = app.emit("vm-pause-map", "close");
        return true;
    }
    false
}

// Limit the registration to the game and recheck the foreground at activation.
// Menu use is independent of game ticks, which can stop on the pause screen.
pub fn watch(app: tauri::AppHandle, shared: Arc<SharedApp>) {
    thread::spawn(move || {
        let mut registered: Option<Shortcut> = None;
        let mut last = (0usize, 0u8);
        let mut lost = 0u8;
        loop {
            let key = KEY.load(Ordering::Relaxed);
            let active = SAVED.lock().ok().and_then(|s| s.as_ref().map(|v| v.game));
            let fg = if key != 0 || active.is_some() {
                foreground()
            } else {
                0
            };
            if let Some(game) = active {
                let focused = fg == game
                    || app
                        .get_webview_window("main")
                        .and_then(|w| w.hwnd().ok())
                        .is_some_and(|h| h.0 as usize == fg);
                lost = if !focused || bounds(game).is_none() || key == 0 {
                    lost.saturating_add(1)
                } else {
                    0
                };
                if lost >= 3 {
                    lost = 0;
                    let _ = app.emit("vm-pause-map", "dismiss");
                }
            } else {
                lost = 0;
            }
            if last != (fg, key) {
                last = (fg, key);
                if let Some(sc) = registered.take() {
                    let _ = app.global_shortcut().unregister(sc);
                }
                if key != 0 && fg != 0 && game_matches(fg, &shared) {
                    if let Ok(sc) = format!("Alt+Key{}", key as char).parse::<Shortcut>() {
                        if app.global_shortcut().register(sc).is_ok() {
                            registered = Some(sc)
                        } else {
                            let _ = app.emit("vm-pause-map", "busy");
                        }
                    }
                }
            }
            thread::sleep(Duration::from_millis(if key == 0 { 500 } else { 180 }));
        }
    });
}

fn geometry(rect: RECT, panel: bool, scale: f64) -> (PhysicalPosition<i32>, PhysicalSize<u32>) {
    let w = rect.right - rect.left;
    let h = rect.bottom - rect.top;
    let margin = (w.min(h) / 35).clamp(6, 30);
    let width = if panel {
        ((370. * scale).round() as i32).min(w - 2 * margin)
    } else {
        w - 2 * margin
    };
    (
        PhysicalPosition::new(rect.left + margin, rect.top + margin),
        PhysicalSize::new(width as u32, (h - 2 * margin) as u32),
    )
}

impl View {
    fn restore(&self, w: &WebviewWindow, focus: bool) {
        let ours = w.hwnd().ok().is_some_and(|h| h.0 as usize == foreground());
        let _ = w.set_always_on_top(self.top);
        let _ = w.set_decorations(self.decorated);
        let _ = w.set_position(self.pos);
        let _ = w.set_size(self.size);
        if self.maximized {
            let _ = w.maximize();
        }
        if self.minimized {
            let _ = w.minimize();
        }
        if self.hidden {
            let _ = w.hide();
        }
        if ours && focus && bounds(self.game).is_some() {
            unsafe {
                SetForegroundWindow(self.game as HWND);
            }
        }
    }
}

#[tauri::command]
pub async fn pause_layout(
    window: WebviewWindow,
    state: tauri::State<'_, Arc<SharedApp>>,
    mode: String,
) -> Result<(), String> {
    let mut saved = SAVED.lock().map_err(|_| "Busy")?;
    if mode == "close" || mode == "dismiss" {
        if let Some(view) = saved.take() {
            view.restore(&window, mode == "close" && game_matches(view.game, &state));
        }
        return Ok(());
    }
    if preview() || KEY.load(Ordering::Relaxed) == 0 || !matches!(mode.as_str(), "panel" | "map") {
        return Err("Disabled".into());
    }
    let game = saved.as_ref().map_or_else(foreground, |v| v.game);
    if !game_matches(game, &state) {
        return Err("GTA".into());
    }
    let rect = bounds(game).ok_or("GTA")?;
    let mut apply = || -> tauri::Result<()> {
        if saved.is_none() {
            let minimized = window.is_minimized()?;
            let hidden = !window.is_visible()?;
            if minimized {
                window.unminimize()?;
            }
            let maximized = window.is_maximized()?;
            if maximized {
                window.unmaximize()?;
            }
            *saved = Some(View {
                game,
                minimized,
                hidden,
                maximized,
                top: window.is_always_on_top()?,
                decorated: window.is_decorated()?,
                pos: window.outer_position()?,
                size: window.inner_size()?,
            });
            window.set_decorations(false)?;
            window.set_always_on_top(true)?;
        }
        let (pos, size) = geometry(rect, mode == "panel", window.scale_factor()?);
        window.set_position(pos)?;
        window.set_size(size)?;
        window.show()?;
        window.set_focus()
    };
    if let Err(error) = apply() {
        if let Some(view) = saved.take() {
            view.restore(&window, false);
        }
        return Err(error.to_string());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn shortcut_is_one_letter_or_off() {
        assert_eq!(binding("M"), Some(b'M'));
        assert_eq!(binding(""), Some(0));
        for invalid in ["+", "MM", "F7", "Ctrl+P", "m", "М"] {
            assert_eq!(binding(invalid), None)
        }
    }
    #[test]
    fn stays_over_game_on_left_monitor() {
        for scale in [1., 1.25, 2.] {
            let r = RECT {
                left: -1920,
                top: 200,
                right: 0,
                bottom: 1280,
            };
            let (pos, full) = geometry(r, false, scale);
            let (at, side) = geometry(r, true, scale);
            assert_eq!(pos, at);
            assert!(pos.x > r.left && pos.x + (full.width as i32) < r.right);
            assert!(pos.y > r.top && pos.y + (full.height as i32) < r.bottom);
            assert!(side.width < full.width && side.width >= 370);
        }
    }
}
