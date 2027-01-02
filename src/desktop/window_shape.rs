//! Clip the outer HWND, including the WebView and the background behind the toolbar.
use std::{ptr::null_mut, sync::Mutex};
use tauri::{WebviewWindow as Window, WindowEvent};
use windows_sys::Win32::{
    Foundation::RECT,
    Graphics::Gdi::{CreateRoundRectRgn, DeleteObject, SetWindowRgn, HRGN},
    UI::WindowsAndMessaging::{GetWindowRect, IsIconic, IsZoomed},
};

#[derive(Clone, Copy, Debug, PartialEq)]
struct Shape {
    width: i32,
    height: i32,
    radius: i32,
}

impl Shape {
    fn new(width: i32, height: i32, scale: f64, expanded: bool) -> Self {
        let radius = if expanded {
            0
        } else {
            (22.0 * scale).round() as i32
        };
        Self {
            width,
            height,
            radius,
        }
    }

    fn region(self) -> HRGN {
        if self.radius == 0 {
            return null_mut();
        }
        let d = self.radius * 2;
        // CreateRoundRectRgn excludes the final coordinate on each axis.
        unsafe { CreateRoundRectRgn(0, 0, self.width + 1, self.height + 1, d, d) }
    }
}

fn refresh(window: &Window, previous: &Mutex<Option<Shape>>) {
    let Ok(handle) = window.hwnd() else { return };
    let hwnd = handle.0;
    let mut rect = RECT::default();
    unsafe {
        if IsIconic(hwnd) != 0 || GetWindowRect(hwnd, &mut rect) == 0 {
            return;
        }
    }
    let (w, h) = (rect.right - rect.left, rect.bottom - rect.top);
    if w <= 0 || h <= 0 {
        return;
    }
    let expanded = unsafe { IsZoomed(hwnd) != 0 } || window.is_fullscreen().unwrap_or(false);
    let shape = Shape::new(w, h, window.scale_factor().unwrap_or(1.0), expanded);
    // Setting a window region can synchronously dispatch more window messages.
    // Record the size and release the lock before entering user32.
    {
        let mut last = previous.lock().unwrap();
        if *last == Some(shape) {
            return;
        }
        *last = Some(shape);
    }
    let region = shape.region();
    if unsafe { SetWindowRgn(hwnd, region, 1) } == 0 {
        // On success the system owns the region, including during resize.
        if !region.is_null() {
            unsafe { DeleteObject(region) };
        }
        *previous.lock().unwrap() = None;
    }
}

pub fn attach(window: &Window) {
    let previous = Mutex::new(None);
    refresh(window, &previous);
    let owner = window.clone();
    window.on_window_event(move |event| {
        if matches!(
            event,
            WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. }
        ) {
            refresh(&owner, &previous);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows_sys::Win32::Graphics::Gdi::{GetRgnBox, PtInRegion};

    #[test]
    fn all_corners_are_cut_without_losing_a_row_or_a_column() {
        for (w, h, scale) in [
            (280, 220, 1.0),
            (1380, 840, 1.0),
            (1725, 1050, 1.25),
            (2070, 1260, 1.5),
            (2760, 1680, 2.0),
        ] {
            let shape = Shape::new(w, h, scale, false);
            let r = shape.region();
            assert!(!r.is_null());
            unsafe {
                let mut b = RECT::default();
                GetRgnBox(r, &mut b);
                assert_eq!((b.left, b.top, b.right, b.bottom), (0, 0, w, h));
                for (x, y) in [(0, 0), (w - 1, 0), (w - 1, h - 1), (0, h - 1)] {
                    assert_eq!(PtInRegion(r, x, y), 0);
                }
                for (x, y) in [
                    (0, h / 2),
                    (w / 2, 0),
                    (w - 1, h / 2),
                    (w / 2, h - 1),
                    (w / 2, h / 2),
                ] {
                    assert_ne!(PtInRegion(r, x, y), 0);
                }
                DeleteObject(r);
            }
            assert!(Shape::new(w, h, scale, true).region().is_null());
        }
    }
}
