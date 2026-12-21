// Instalador de Leonida Map - Mapa Interactivo.
// El mismo .exe hace de instalador (con la app empaquetada al final del archivo)
// y de desinstalador (copia sin el paquete, en la carpeta instalada).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::fs::{self, File};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::OnceLock;
use std::time::{Duration, Instant};
use tauri::Emitter;

const MAGIC: &[u8; 8] = b"LMPAYLD1";
const APP_EXE: &str = "Leonida Map - Mapa Interactivo.exe";
const APP_NAME: &str = "Leonida Map - Mapa Interactivo";
const SHORT_NAME: &str = "Leonida Map";
const UNINST_EXE: &str = "Desinstalar Leonida Map.exe";
const UNINST_LIST: &str = "desinstalar.json";
const REG_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\LeonidaMap";
const OLD_INNO_KEY: &str =
    r"Software\Microsoft\Windows\CurrentVersion\Uninstall\{8E4C7A91-3D2B-4F62-9A15-6C0E4D2F8B1A}_is1";
const HOMEPAGE: &str = "https://github.com/Knavt/ViceMeridian";
const VERSION: &str = env!("CARGO_PKG_VERSION");
const NO_WINDOW: u32 = 0x0800_0000;

// ---------------------------------------------------------------- modo de arranque
struct Mode {
    uninstall: bool,
    dir: Option<PathBuf>,
    temp_copy: Option<PathBuf>,
}
static MODE: OnceLock<Mode> = OnceLock::new();

fn arg_value(args: &[String], name: &str) -> Option<String> {
    args.iter().position(|a| a == name).and_then(|i| args.get(i + 1).cloned())
}

// ---------------------------------------------------------------- paquete al final del .exe
struct Payload {
    offset: u64,
    len: u64,
}

fn find_payload() -> io::Result<Option<Payload>> {
    let exe = std::env::current_exe()?;
    let mut f = File::open(exe)?;
    let size = f.metadata()?.len();
    if size < 16 {
        return Ok(None);
    }
    f.seek(SeekFrom::Start(size - 16))?;
    let mut tail = [0u8; 16];
    f.read_exact(&mut tail)?;
    if &tail[8..16] != MAGIC {
        return Ok(None);
    }
    let len = u64::from_le_bytes(tail[0..8].try_into().unwrap());
    if len + 16 > size {
        return Ok(None);
    }
    Ok(Some(Payload { offset: size - 16 - len, len }))
}

/// Ventana de lectura sobre una parte del archivo (el .zip pegado al final del .exe).
struct Section {
    f: File,
    start: u64,
    len: u64,
    pos: u64,
}
impl Section {
    fn open(p: &Payload) -> io::Result<Self> {
        let mut f = File::open(std::env::current_exe()?)?;
        f.seek(SeekFrom::Start(p.offset))?;
        Ok(Section { f, start: p.offset, len: p.len, pos: 0 })
    }
}
impl Read for Section {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        let left = self.len.saturating_sub(self.pos) as usize;
        if left == 0 {
            return Ok(0);
        }
        let n = buf.len().min(left);
        let r = self.f.read(&mut buf[..n])?;
        self.pos += r as u64;
        Ok(r)
    }
}
impl Seek for Section {
    fn seek(&mut self, to: SeekFrom) -> io::Result<u64> {
        let target = match to {
            SeekFrom::Start(n) => n as i64,
            SeekFrom::End(n) => self.len as i64 + n,
            SeekFrom::Current(n) => self.pos as i64 + n,
        };
        if target < 0 {
            return Err(io::Error::new(io::ErrorKind::InvalidInput, "seek negativo"));
        }
        self.pos = target as u64;
        self.f.seek(SeekFrom::Start(self.start + self.pos))?;
        Ok(self.pos)
    }
}

fn open_archive() -> Result<zip::ZipArchive<Section>, String> {
    let p = find_payload()
        .map_err(|e| e.to_string())?
        .ok_or("este instalador no tiene los archivos de la app adentro")?;
    zip::ZipArchive::new(Section::open(&p).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

// ---------------------------------------------------------------- utilidades de Windows
fn is_win11() -> bool {
    use winreg::{enums::HKEY_LOCAL_MACHINE, RegKey};
    RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey(r"SOFTWARE\Microsoft\Windows NT\CurrentVersion")
        .and_then(|k| k.get_value::<String, _>("CurrentBuildNumber"))
        .ok()
        .and_then(|b| b.parse::<u32>().ok())
        .map(|b| b >= 22000)
        .unwrap_or(false)
}

fn default_dir() -> PathBuf {
    // Si ya está instalado, proponer la misma carpeta
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    for key in [REG_KEY, OLD_INNO_KEY] {
        if let Ok(k) = hkcu.open_subkey(key) {
            if let Ok(loc) = k.get_value::<String, _>("InstallLocation") {
                let loc = loc.trim_end_matches('\\').to_string();
                if !loc.is_empty() {
                    return PathBuf::from(loc);
                }
            }
        }
    }
    dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from(r"C:\Leonida Map"))
        .join("Programs")
        .join(SHORT_NAME)
}

/// Siempre se instala dentro de una carpeta propia "Leonida Map",
/// así desinstalar nunca puede borrar otras cosas.
fn ensure_own_folder(p: PathBuf) -> PathBuf {
    let ends_ok = p
        .file_name()
        .map(|n| n.to_string_lossy().eq_ignore_ascii_case(SHORT_NAME))
        .unwrap_or(false);
    if ends_ok { p } else { p.join(SHORT_NAME) }
}

fn start_menu_dir() -> Option<PathBuf> {
    dirs::data_dir().map(|d| d.join(r"Microsoft\Windows\Start Menu\Programs").join(SHORT_NAME))
}

fn kill_app() {
    let _ = Command::new("taskkill")
        .args(["/F", "/IM", APP_EXE])
        .creation_flags(NO_WINDOW)
        .status();
}

fn ps_quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''"))
}

fn create_shortcut(lnk: &Path, target: &Path, workdir: &Path, desc: &str) -> Result<(), String> {
    if let Some(parent) = lnk.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let script = format!(
        "$s=(New-Object -ComObject WScript.Shell).CreateShortcut({lnk});$s.TargetPath={t};$s.WorkingDirectory={w};$s.IconLocation={i};$s.Description={d};$s.Save()",
        lnk = ps_quote(&lnk.to_string_lossy()),
        t = ps_quote(&target.to_string_lossy()),
        w = ps_quote(&workdir.to_string_lossy()),
        i = ps_quote(&format!("{},0", target.to_string_lossy())),
        d = ps_quote(desc),
    );
    // -EncodedCommand evita cualquier problema de comillas en las rutas
    let utf16: Vec<u8> = script.encode_utf16().flat_map(|c| c.to_le_bytes()).collect();
    use base64::Engine;
    let enc = base64::engine::general_purpose::STANDARD.encode(utf16);
    let st = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", &enc])
        .creation_flags(NO_WINDOW)
        .status()
        .map_err(|e| e.to_string())?;
    if st.success() { Ok(()) } else { Err(format!("no se pudo crear el acceso directo {}", lnk.display())) }
}

#[derive(Serialize, serde::Deserialize, Default)]
struct InstallList {
    files: Vec<String>,
    shortcuts: Vec<String>,
    start_menu_dir: Option<String>,
}

#[derive(Clone, Serialize)]
struct Progress {
    pct: f64,
    file: String,
    step: String,
}

fn emit(app: Option<&tauri::AppHandle>, pct: f64, file: &str, step: &str) {
    if let Some(app) = app {
        let _ = app.emit("progreso", Progress { pct, file: file.to_string(), step: step.to_string() });
    }
}

// ---------------------------------------------------------------- comandos para la ventana
#[derive(Serialize)]
struct Info {
    mode: String,
    dir: String,
    version: String,
    size_mb: u64,
    mica: bool,
}

#[tauri::command]
fn info() -> Info {
    let m = MODE.get().unwrap();
    let size = if m.uninstall {
        0
    } else {
        open_archive()
            .map(|mut a| (0..a.len()).filter_map(|i| a.by_index(i).ok().map(|f| f.size())).sum::<u64>())
            .unwrap_or(0)
    };
    let dir = m.dir.clone().unwrap_or_else(default_dir);
    Info {
        mode: if m.uninstall { "uninstall" } else { "install" }.into(),
        dir: dir.to_string_lossy().into(),
        version: VERSION.into(),
        size_mb: (size as f64 / 1_048_576.0).ceil() as u64,
        mica: is_win11(),
    }
}

#[tauri::command]
async fn pick_dir(current: String) -> Option<String> {
    let start = PathBuf::from(&current);
    let start = start.parent().map(Path::to_path_buf).unwrap_or(start);
    rfd::FileDialog::new()
        .set_directory(start)
        .pick_folder()
        .map(|p| ensure_own_folder(p).to_string_lossy().into())
}

#[tauri::command]
async fn install(app: tauri::AppHandle, dir: String, desktop: bool, start_menu: bool) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || do_install(Some(&app), PathBuf::from(dir), desktop, start_menu))
        .await
        .map_err(|e| e.to_string())?
}

fn do_install(app: Option<&tauri::AppHandle>, dir: PathBuf, desktop: bool, start_menu: bool) -> Result<(), String> {
    let dir = ensure_own_folder(dir);
    emit(app, 0.0, "", "prep");
    kill_app();
    std::thread::sleep(Duration::from_millis(300));
    fs::create_dir_all(&dir).map_err(|e| format!("no se pudo crear la carpeta: {e}"))?;

    let mut archive = open_archive()?;
    let total: u64 = (0..archive.len()).filter_map(|i| archive.by_index(i).ok().map(|f| f.size())).sum::<u64>().max(1);
    let mut done: u64 = 0;
    let mut list = InstallList::default();
    let mut last = Instant::now() - Duration::from_secs(1);
    let mut buf = vec![0u8; 256 * 1024];

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let rel = match entry.enclosed_name() {
            Some(p) => p,
            None => continue, // ruta insegura: se ignora
        };
        let out = dir.join(&rel);
        if entry.is_dir() {
            fs::create_dir_all(&out).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(parent) = out.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let shown = rel.to_string_lossy().to_string();
        let mut f = File::create(&out).map_err(|e| format!("{}: {e}", out.display()))?;
        loop {
            let n = entry.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            f.write_all(&buf[..n]).map_err(|e| format!("{}: {e}", out.display()))?;
            done += n as u64;
            if last.elapsed() > Duration::from_millis(60) {
                emit(app, done as f64 * 96.0 / total as f64, &shown, "copy");
                last = Instant::now();
            }
        }
        list.files.push(shown);
    }

    // Desinstalador: el mismo .exe sin el paquete de archivos
    emit(app, 97.0, "", "links");
    let payload = find_payload().map_err(|e| e.to_string())?.ok_or("paquete no encontrado")?;
    let mut me = File::open(std::env::current_exe().map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let mut stub = vec![0u8; payload.offset as usize];
    me.read_exact(&mut stub).map_err(|e| e.to_string())?;
    fs::write(dir.join(UNINST_EXE), &stub).map_err(|e| e.to_string())?;

    // Accesos directos
    let exe = dir.join(APP_EXE);
    let desc = "Mapa interactivo 3D de GTA VI (Leonida)";
    if desktop {
        if let Some(d) = dirs::desktop_dir() {
            let lnk = d.join(format!("{SHORT_NAME}.lnk"));
            create_shortcut(&lnk, &exe, &dir, desc)?;
            list.shortcuts.push(lnk.to_string_lossy().into());
        }
    }
    if start_menu {
        if let Some(sm) = start_menu_dir() {
            create_shortcut(&sm.join(format!("{APP_NAME}.lnk")), &exe, &dir, desc)?;
            create_shortcut(&sm.join(format!("Desinstalar {SHORT_NAME}.lnk")), &dir.join(UNINST_EXE), &dir, "Desinstalar Leonida Map")?;
            list.start_menu_dir = Some(sm.to_string_lossy().into());
        }
    }
    fs::write(dir.join(UNINST_LIST), serde_json::to_vec_pretty(&list).unwrap()).map_err(|e| e.to_string())?;

    // Entrada en "Aplicaciones instaladas" de Windows
    {
        use winreg::{enums::HKEY_CURRENT_USER, RegKey};
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (k, _) = hkcu.create_subkey(REG_KEY).map_err(|e| e.to_string())?;
        let d = dir.to_string_lossy().to_string();
        let _ = k.set_value("DisplayName", &APP_NAME.to_string());
        let _ = k.set_value("DisplayVersion", &VERSION.to_string());
        let _ = k.set_value("Publisher", &"ViceMeridian".to_string());
        let _ = k.set_value("DisplayIcon", &format!("{}\\{},0", d, APP_EXE));
        let _ = k.set_value("InstallLocation", &d);
        let _ = k.set_value("UninstallString", &format!("\"{}\\{}\"", d, UNINST_EXE));
        let _ = k.set_value("URLInfoAbout", &HOMEPAGE.to_string());
        let _ = k.set_value("EstimatedSize", &((total / 1024) as u32));
        let _ = k.set_value("NoModify", &1u32);
        let _ = k.set_value("NoRepair", &1u32);
        // Si estaba instalado con el instalador viejo (Inno Setup), se reemplaza su entrada
        let same_dir = hkcu
            .open_subkey(OLD_INNO_KEY)
            .and_then(|k| k.get_value::<String, _>("InstallLocation"))
            .map(|l| PathBuf::from(l.trim_end_matches('\\')) == dir)
            .unwrap_or(false);
        if same_dir {
            let _ = hkcu.delete_subkey_all(OLD_INNO_KEY);
            for f in ["unins000.exe", "unins000.dat"] {
                let _ = fs::remove_file(dir.join(f));
            }
        }
    }
    emit(app, 100.0, "", "links");
    Ok(())
}

#[tauri::command]
async fn uninstall(app: tauri::AppHandle, dir: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || do_uninstall(Some(&app), PathBuf::from(dir)))
        .await
        .map_err(|e| e.to_string())?
}

fn do_uninstall(app: Option<&tauri::AppHandle>, dir: PathBuf) -> Result<(), String> {
    // Seguridad: solo se borra una carpeta "Leonida Map" que tenga la app instalada
    let is_ours = dir
        .file_name()
        .map(|n| n.to_string_lossy().eq_ignore_ascii_case(SHORT_NAME))
        .unwrap_or(false)
        && dir.join(APP_EXE).exists();
    if !is_ours {
        return Err(format!("{} no parece una instalación de Leonida Map", dir.display()));
    }
    emit(app, 0.0, "", "prep");
    kill_app();
    std::thread::sleep(Duration::from_millis(300));

    let list: InstallList = fs::read(dir.join(UNINST_LIST))
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default();
    let n = list.files.len().max(1) as f64;
    for (i, f) in list.files.iter().enumerate() {
        let _ = fs::remove_file(dir.join(f));
        if i % 25 == 0 {
            emit(app, i as f64 * 80.0 / n, f, "remove");
        }
    }
    // La carpeta data puede tener archivos que bajó después el actualizador
    emit(app, 85.0, "data", "remove");
    let _ = fs::remove_dir_all(dir.join("data"));
    let _ = fs::remove_file(dir.join(APP_EXE));

    for s in &list.shortcuts {
        let _ = fs::remove_file(s);
    }
    if let Some(sm) = list.start_menu_dir.map(PathBuf::from).or_else(start_menu_dir) {
        let _ = fs::remove_dir_all(sm);
    }
    // Acceso directo del instalador viejo en el Escritorio
    if let Some(d) = dirs::desktop_dir() {
        let old = d.join(format!("{SHORT_NAME}.lnk"));
        if list.shortcuts.is_empty() {
            let _ = fs::remove_file(old);
        }
    }
    {
        use winreg::{enums::HKEY_CURRENT_USER, RegKey};
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let _ = hkcu.delete_subkey_all(REG_KEY);
        let old_here = hkcu
            .open_subkey(OLD_INNO_KEY)
            .and_then(|k| k.get_value::<String, _>("InstallLocation"))
            .map(|l| PathBuf::from(l.trim_end_matches('\\')) == dir)
            .unwrap_or(false);
        if old_here {
            let _ = hkcu.delete_subkey_all(OLD_INNO_KEY);
        }
    }
    let _ = fs::remove_file(dir.join(UNINST_LIST));
    let _ = fs::remove_file(dir.join(UNINST_EXE));
    for f in ["unins000.exe", "unins000.dat", "LEEME.txt"] {
        let _ = fs::remove_file(dir.join(f));
    }
    let _ = fs::remove_dir(&dir); // solo si quedó vacía
    emit(app, 100.0, "", "done");
    Ok(())
}

#[tauri::command]
fn launch(dir: String) {
    let d = PathBuf::from(dir);
    let _ = Command::new(d.join(APP_EXE)).current_dir(&d).spawn();
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

// ---------------------------------------------------------------- arranque
/// Borra la copia temporal del desinstalador unos segundos después de cerrar.
fn delete_temp_copy() {
    if let Some(tmp) = MODE.get().and_then(|m| m.temp_copy.clone()) {
        let _ = Command::new("cmd")
            .args(["/C", "ping 127.0.0.1 -n 3 > nul & del /f /q"])
            .arg(&tmp)
            .creation_flags(NO_WINDOW)
            .spawn();
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let exe = std::env::current_exe().unwrap_or_default();
    let named_uninstaller = exe
        .file_name()
        .map(|n| n.to_string_lossy().eq_ignore_ascii_case(UNINST_EXE))
        .unwrap_or(false);

    // El desinstalador no se puede borrar a sí mismo mientras corre:
    // se copia a la carpeta temporal y sigue desde ahí.
    if named_uninstaller && !args.iter().any(|a| a == "--from-temp") {
        let dir = exe.parent().map(Path::to_path_buf).unwrap_or_default();
        let tmp = std::env::temp_dir().join("leonida-map-desinstalar.exe");
        if fs::copy(&exe, &tmp).is_ok() {
            let mut c = Command::new(&tmp);
            c.args(["--uninstall", "--from-temp", "--dir"]).arg(&dir);
            if args.iter().any(|a| a == "--silent") {
                c.arg("--silent");
            }
            let _ = c.spawn();
            return;
        }
    }

    let is_uninstall = named_uninstaller || args.iter().any(|a| a == "--uninstall");
    let dir = arg_value(&args, "--dir").map(PathBuf::from).or_else(|| {
        if is_uninstall { exe.parent().map(Path::to_path_buf) } else { None }
    });
    let temp_copy = if args.iter().any(|a| a == "--from-temp") { Some(exe.clone()) } else { None };
    let _ = MODE.set(Mode { uninstall: is_uninstall, dir: dir.clone(), temp_copy });

    // Modo silencioso (sin ventana), útil para pruebas o instalaciones automáticas:
    //   instalador.exe --silent [--dir <carpeta>] [--no-shortcuts]
    //   instalador.exe --silent --uninstall --dir <carpeta>
    if args.iter().any(|a| a == "--silent") {
        let target = dir.unwrap_or_else(default_dir);
        let shortcuts = !args.iter().any(|a| a == "--no-shortcuts");
        let r = if is_uninstall { do_uninstall(None, target) } else { do_install(None, target, shortcuts, shortcuts) };
        delete_temp_copy();
        if let Err(e) = r {
            let _ = fs::write(std::env::temp_dir().join("leonida-map-instalador-error.txt"), e);
            std::process::exit(1);
        }
        std::process::exit(0);
    }

    let app = tauri::Builder::default()
        .setup(|app| {
            use tauri::Manager;
            if let Some(w) = app.get_webview_window("main") {
                if is_win11() {
                    use tauri::window::{Effect, EffectState, EffectsBuilder};
                    let _ = w.set_effects(EffectsBuilder::new().effect(Effect::Mica).state(EffectState::Active).build());
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![info, pick_dir, install, uninstall, launch, quit])
        .build(tauri::generate_context!())
        .expect("no se pudo iniciar el instalador");

    app.run(|_, event| {
        if let tauri::RunEvent::Exit = event {
            delete_temp_copy();
        }
    });
}
