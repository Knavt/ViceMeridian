use std::{env, fs, io::Read, path::PathBuf};

fn main() {
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    for i in 1..=4 {
        let file = format!("leonida_phone_data_{i}.luau");
        let source = PathBuf::from("../../mod/lib").join(&file);
        println!("cargo:rerun-if-changed={}", source.display());
        let bytes = fs::read(source).unwrap();
        let mut packed = Vec::new();
        brotli::CompressorReader::new(&bytes[..], 8192, 9, 20)
            .read_to_end(&mut packed)
            .unwrap();
        fs::write(out.join(format!("{file}.br")), packed).unwrap();
    }
    tauri_build::build()
}
