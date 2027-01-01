//! Discover only GTA VI XGameSave roots. No recursive disk walk, config execution
//! or filesystem paths supplied by the web view. Revalidate at each read.
use super::*;
#[cfg(test)]
mod tests;
use std::{
    env,
    time::{Duration, Instant},
};

const TITLE: &str = "7952987A";
const MAX_FOLDERS: usize = 24;
const LAYOUTS: &[&str] = &[
    "data",
    "Larp/data",
    "runner/data",
    "d3d12/data",
    "game/data",
];
struct CachedRoots {
    when: Instant,
    active_install: Option<PathBuf>,
    roots: Vec<Root>,
}
static CACHE: Mutex<Option<CachedRoots>> = Mutex::new(None);

fn leaf(path: &Path) -> &str {
    path.file_name().and_then(|s| s.to_str()).unwrap_or("")
}
fn key(path: &Path) -> String {
    let s = path.to_string_lossy();
    s.trim_start_matches(r"\\?\")
        .replace('\\', "/")
        .to_lowercase()
}
fn hash<T: Hash + ?Sized>(value: &T) -> u64 {
    let mut h = DefaultHasher::new();
    value.hash(&mut h);
    h.finish()
}
#[derive(Clone, Debug)]
pub(super) struct Root {
    pub path: PathBuf,
    pub name: String,
    old_vodka: bool,
}
impl Root {
    pub fn new(path: PathBuf) -> Self {
        let mut base = path.parent().unwrap_or(&path);
        if leaf(base).eq_ignore_ascii_case(TITLE) {
            base = base.parent().unwrap_or(base)
        }
        if leaf(base).eq_ignore_ascii_case("data") {
            base = base.parent().unwrap_or(base)
        }
        if ["d3d12", "game", "runner", "native"].contains(&leaf(base).to_ascii_lowercase().as_str())
        {
            base = base.parent().unwrap_or(base)
        }
        let name = match leaf(base).to_ascii_lowercase().as_str() {
            "app.skuza.vodka" | "vodka" => "VODKA",
            "app.vglalala.vodka-rdna" => "VODKA RDNA",
            "app.tequila.launcher" => "Tequila",
            "victory" => "VIctory / FoxHound",
            "larp" => "Larp",
            "darner" => "Darner",
            "victoryx" => "ReVive",
            "leonida" => "Leonida / Mandy",
            "longroad" => "Longroad",
            "" => "GTA VI",
            _ => leaf(base),
        }
        .chars()
        .take(48)
        .collect();
        Self {
            path,
            name,
            old_vodka: false,
        }
    }
    pub fn id(&self, folder: &Path) -> String {
        if self.old_vodka {
            // 2.1.8/9 links used std::path::Path and the default Roaming path.
            format!("vodka-{:016x}", hash(folder))
        } else {
            format!("slot-{:016x}", hash(&key(folder)))
        }
    }
}
#[derive(Default)]
struct Search(Vec<Root>);
impl Search {
    fn add(&mut self, path: PathBuf) {
        if safe_dir(&path) && !self.0.iter().any(|r| key(&r.path) == key(&path)) {
            self.0.push(Root::new(path));
        }
    }
    fn data(&mut self, dir: &Path) {
        self.add(dir.join(TITLE).join("saves"));
    }
    fn install(&mut self, dir: &Path) {
        if !safe_dir(dir) {
            return;
        }
        for sub in LAYOUTS {
            self.data(&dir.join(sub));
        }
    }
    fn configured(&mut self, dir: &Path) {
        self.install(dir);
        self.data(&dir.join("Native/data"));
        if ["bin", "runner", "d3d12", "launcher", "game", "native"]
            .contains(&leaf(dir).to_ascii_lowercase().as_str())
        {
            if let Some(parent) = dir.parent() {
                self.install(parent);
            }
        }
    }
    fn selected(&mut self, dir: &Path) {
        if !safe_dir(dir) {
            return;
        }
        // Picking a child (including vN) remembers the root, never a specific
        // generation. Watch links still refer to a single slot.
        if let Some(saves) = dir
            .ancestors()
            .take(5)
            .find(|p| leaf(p).eq_ignore_ascii_case("saves"))
        {
            self.add(saves.to_owned());
        }
        if leaf(dir).eq_ignore_ascii_case(TITLE) {
            self.add(dir.join("saves"));
        }
        self.data(dir);
        self.configured(dir);
    }
    fn darner(&mut self, local: &Path) {
        let Some((raw, _)) = small(&local.join("darner/folders.txt")) else {
            return;
        };
        let Ok(text) = std::str::from_utf8(&raw) else {
            return;
        };
        for line in text.trim_start_matches('\u{feff}').lines() {
            if let Some((var, value)) = line.split_once('=') {
                let path = Path::new(value.trim().trim_matches('"'));
                match var.trim() {
                    "DARNER_HOME" => self.data(&path.join("data")),
                    "DARNER_DATA_DIR" => self.data(path),
                    _ => (),
                }
            }
        }
    }
    // AppData and Games: one directory level, probe the title signature only.
    // At a drive root restrict probes to launcher/game names.
    fn children(&mut self, base: &Path, drive: bool) {
        if !safe_dir(base) {
            return;
        }
        let Ok(list) = fs::read_dir(base) else { return };
        for entry in list.flatten() {
            let dir = entry.path();
            let name = leaf(&dir).to_ascii_lowercase();
            let known = [
                "larp",
                "cnf-larp",
                "darner",
                "victory",
                "foxhound",
                "revictory",
                "longroad",
                "vodka",
                "justcity",
                "leila",
                "tequila",
                "kestrel",
                "mandy",
                "leonida",
                "minixs",
                "clancy",
                "yotikz",
                "palmline",
                "kelvaroq",
                "darlinglucia",
                "revive",
                "zonx",
                "gta",
            ]
            .iter()
            .any(|prefix| name.starts_with(prefix));
            if (drive && !known) || !entry.metadata().is_ok_and(|m| m.is_dir() && plain(&m)) {
                continue;
            }
            if known {
                self.install(&dir)
            } else {
                // Skip unrelated programs before walking the remaining components.
                let data = dir.join("data");
                if fs::symlink_metadata(&data).is_ok_and(|m| m.is_dir() && plain(&m)) {
                    self.data(&data)
                }
            }
        }
    }
    fn app_data(&mut self, roaming: Option<&Path>, local: Option<&Path>) {
        if let Some(dir) = roaming {
            let original = dir.join("app.skuza.vodka/data/7952987A/saves");
            if safe_dir(&original) {
                let mut old = Root::new(original);
                old.old_vodka = true;
                self.0.push(old);
            }
            self.children(dir, false);
        }
        if let Some(dir) = local {
            self.children(dir, false);
            self.darner(dir);
            if let Some(parent) = dir.parent() {
                self.data(&parent.join("LocalLow/darner/data"));
            }
        }
    }
}
#[cfg(windows)]
pub(crate) fn drives() -> Vec<PathBuf> {
    use windows_sys::Win32::Storage::FileSystem::{GetDriveTypeW, GetLogicalDrives};
    // SAFETY: GetLogicalDrives takes no arguments. Each root is NUL-terminated.
    let mask = unsafe { GetLogicalDrives() };
    (0..26)
        .filter_map(|i| {
            if mask & (1 << i) == 0 {
                return None;
            }
            let letter = b'A' + i;
            let root = [letter as u16, 58, 92, 0];
            (unsafe { GetDriveTypeW(root.as_ptr()) } == 3)
                .then(|| PathBuf::from(format!("{}:\\", letter as char)))
        })
        .collect()
}
#[cfg(not(windows))]
pub(crate) fn drives() -> Vec<PathBuf> {
    Vec::new()
}

pub(super) fn discover(refresh: bool) -> Vec<Root> {
    let mut cache = CACHE.lock().unwrap_or_else(|e| e.into_inner());
    let active = ACTIVE_INSTALL
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    discover_with(&mut cache, refresh, active, configured_sources)
}

fn discover_with(
    cache: &mut Option<CachedRoots>,
    refresh: bool,
    active: Option<PathBuf>,
    sources: impl FnOnce() -> Search,
) -> Vec<Root> {
    if !refresh {
        if let Some(previous) = cache.as_ref() {
            if previous.active_install == active
                && previous.when.elapsed() < Duration::from_secs(300)
            {
                return previous.roots.clone();
            }
        }
    }
    // Preserve all configured roots and their existing slot IDs, including
    // legacy VODKA links. A new runner never changes a watched slot.
    let mut search = sources();
    if let Some(dir) = &active {
        search.configured(dir);
    }
    *cache = Some(CachedRoots {
        when: Instant::now(),
        active_install: active,
        roots: search.0.clone(),
    });
    search.0
}

fn configured_sources() -> Search {
    let mut search = Search::default();
    let var = |name: &str| env::var_os(name).map(PathBuf::from);
    search.app_data(var("APPDATA").as_deref(), var("LOCALAPPDATA").as_deref());
    for key in [
        "LARP",
        "VICTORY",
        "DARNER",
        "LONGROAD",
        "VODKA",
        "FOXHOUND",
        "JUSTCITY",
        "REVICTORY",
    ] {
        if let Some(dir) = var(&format!("{key}_DATA_DIR")) {
            search.data(&dir)
        }
        if let Some(dir) = var(&format!("{key}_HOME")) {
            search.data(&dir.join("data"))
        }
    }
    let cfg = crate::load_config(&crate::resolve_app_data_dir());
    search.configured(Path::new(&cfg.vise_dir));
    if let Some(dir) = Path::new(&cfg.game_exe).parent() {
        search.configured(dir)
    }
    for drive in drives() {
        search.children(&drive, true);
        search.children(&drive.join("Games"), false);
    }
    for dir in folders() {
        search.add(dir)
    }
    search
}

fn registry() -> PathBuf {
    crate::resolve_app_data_dir().join("save-folders.json")
}
fn folders() -> Vec<PathBuf> {
    small(&registry())
        .and_then(|(bytes, _)| serde_json::from_slice::<Vec<PathBuf>>(&bytes).ok())
        .unwrap_or_default()
        .into_iter()
        .take(MAX_FOLDERS)
        .filter(|p| local(p) && leaf(p).eq_ignore_ascii_case("saves"))
        .collect()
}
fn save(list: &[PathBuf]) -> Result<(), String> {
    let file = registry();
    let bytes = serde_json::to_vec(list).map_err(|_| "settings")?;
    if list.len() > MAX_FOLDERS || bytes.len() as u64 > SMALL {
        return Err("limit".into());
    }
    if !file.parent().is_some_and(safe_dir) {
        return Err("settings".into());
    }
    crate::vault::replace(&file, &bytes).map_err(|_| "settings")?;
    *CACHE.lock().map_err(|_| "busy")? = None;
    Ok(())
}
pub(super) fn folder_id(path: &Path) -> String {
    format!("folder-{:016x}", hash(&key(path)))
}
#[derive(Serialize)]
pub struct Folder {
    id: String,
    label: String,
}
#[tauri::command]
pub fn save_folders() -> Vec<Folder> {
    folders()
        .into_iter()
        .map(|path| {
            let id = folder_id(&path);
            let label = format!("{} · {}", Root::new(path).name, &id[id.len() - 6..]);
            Folder { id, label }
        })
        .collect()
}
#[tauri::command]
pub async fn choose_save_folder() -> Result<bool, String> {
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_title("GTA VI · data / 7952987A / saves")
        .pick_folder()
        .await
    else {
        return Ok(false);
    };
    let path = file.path().to_owned();
    tauri::async_runtime::spawn_blocking(move || {
        let mut search = Search::default();
        search.selected(&path);
        search.0.retain(|root| !scan(root, None).is_empty());
        if search.0.is_empty() {
            return Err("folder".into());
        }
        let _lock = PICKED.lock().map_err(|_| "busy")?;
        let mut list = folders();
        for root in search.0 {
            if !list.iter().any(|p| key(p) == key(&root.path)) {
                list.push(root.path)
            }
        }
        save(&list)?;
        Ok(true)
    })
    .await
    .map_err(|_| "worker".to_string())?
}
#[tauri::command]
pub fn forget_save_folder(id: String) -> Result<(), String> {
    let _lock = PICKED.lock().map_err(|_| "busy")?;
    let mut list = folders();
    list.retain(|p| folder_id(p) != id);
    save(&list)
}
