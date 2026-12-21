// Arma el instalador final: pega la app (en .zip) al final del .exe del instalador.
// Uso: empaquetar <instalador_sin_paquete.exe> <carpeta_release> <salida.exe>
//
// Incluye: "Leonida Map - Mapa Interactivo.exe", LEEME.txt (si existe) y la carpeta data\.
// Nunca incluye data\cloud_update.json (tiene la clave vieja de Cloudflare) ni instaladores.
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use zip::write::SimpleFileOptions;
use zip::CompressionMethod;

const MAGIC: &[u8; 8] = b"LMPAYLD1";
const APP_EXE: &str = "Leonida Map - Mapa Interactivo.exe";
const EXCLUDE: &[&str] = &["data/cloud_update.json"];
const STORED_EXT: &[&str] = &["jpg", "jpeg", "png", "webp", "gif", "mp4", "zip", "7z", "glb"];

fn add_file(zw: &mut zip::ZipWriter<File>, path: &Path, name: &str) -> io::Result<()> {
    let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let opts = if STORED_EXT.contains(&ext.as_str()) {
        SimpleFileOptions::default().compression_method(CompressionMethod::Stored)
    } else {
        SimpleFileOptions::default().compression_method(CompressionMethod::Deflated).compression_level(Some(9))
    };
    zw.start_file(name, opts)?;
    io::copy(&mut File::open(path)?, zw)?;
    Ok(())
}

fn walk(zw: &mut zip::ZipWriter<File>, root: &Path, dir: &Path, count: &mut usize) -> io::Result<()> {
    let mut entries: Vec<PathBuf> = fs::read_dir(dir)?.filter_map(|e| e.ok().map(|e| e.path())).collect();
    entries.sort();
    for p in entries {
        let rel = p.strip_prefix(root).unwrap().to_string_lossy().replace('\\', "/");
        let low = rel.to_lowercase();
        let es_instalador = !rel.contains('/') && low.ends_with(".exe") && (low.contains("instalador") || low.contains("setup"));
        if EXCLUDE.contains(&rel.as_str()) || es_instalador {
            println!("  (excluido) {rel}");
            continue;
        }
        if p.is_dir() {
            walk(zw, root, &p, count)?;
        } else {
            add_file(zw, &p, &rel)?;
            *count += 1;
        }
    }
    Ok(())
}

fn main() -> io::Result<()> {
    let a: Vec<String> = std::env::args().collect();
    if a.len() != 4 {
        eprintln!("Uso: empaquetar <instalador.exe> <carpeta_release> <salida.exe>");
        std::process::exit(2);
    }
    let (stub, release, out) = (Path::new(&a[1]), Path::new(&a[2]), Path::new(&a[3]));
    let app_exe = release.join(APP_EXE);
    if !app_exe.exists() {
        eprintln!("No encuentro {}", app_exe.display());
        std::process::exit(1);
    }

    let zip_path = out.with_extension("paquete.zip");
    let mut zw = zip::ZipWriter::new(File::create(&zip_path)?);
    let mut count = 0usize;
    add_file(&mut zw, &app_exe, APP_EXE)?;
    count += 1;
    let leeme = release.join("LEEME.txt");
    if leeme.exists() {
        add_file(&mut zw, &leeme, "LEEME.txt")?;
        count += 1;
    }
    walk(&mut zw, release, &release.join("data"), &mut count)?;
    zw.finish()?;

    let zip_bytes = fs::read(&zip_path)?;
    let mut o = File::create(out)?;
    o.write_all(&fs::read(stub)?)?;
    o.write_all(&zip_bytes)?;
    o.write_all(&(zip_bytes.len() as u64).to_le_bytes())?;
    o.write_all(MAGIC)?;
    drop(o);
    fs::remove_file(&zip_path)?;
    println!(
        "listo: {} archivos, paquete {:.1} MB, instalador {:.1} MB -> {}",
        count,
        zip_bytes.len() as f64 / 1_048_576.0,
        fs::metadata(out)?.len() as f64 / 1_048_576.0,
        out.display()
    );
    Ok(())
}
