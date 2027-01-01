use super::*;

fn frame() -> Frame {
    Frame {
        seq: "cafebabe00112233".into(),
        pins: vec![Point {
            id: "a".into(),
            title: "Карта \"\\\nA".into(),
            x: -10.0,
            y: 5.0,
            z: 0.0,
            color: 0xffd464,
            sprite: "blip_cash".into(),
            art: String::new(),
        }],
        x: 0.,
        y: 0.,
        live: true,
        found: 3,
        total: 8,
        cars: 1,
        cards: 1,
        notice: "".into(),
        until: 0,
        controls: true,
        blips: true,
        palette: false,
    }
}

#[test]
fn coincident_pins_keep_distinct_menu_indices_and_valid_ids() {
    let mut f = frame();
    let mut other = f.pins[0].clone();
    other.id = "b".into();
    other.title = "Different challenge".into();
    f.pins.push(other);
    assert!(f.check().is_ok());
    let script = f.script();
    assert_eq!(script.matches("sprite=\"blip_cash\"").count(), 2);
    assert!(script.find("id=\"a\"").unwrap() < script.find("id=\"b\"").unwrap());
    for invalid in ["a", "", "  ", "b\nc", "b\0c"] {
        f.pins[1].id = invalid.into();
        assert!(f.check().is_err());
    }
}

#[test]
fn script_is_data_and_only_managed_files_are_replaced() {
    let mut f = frame();
    assert!(f.check().is_ok());
    let s = f.script();
    assert!(s.contains(r#"name="Карта \"\\ A""#));
    assert!(s.contains(r#"color=0xFFD464,sprite="blip_cash""#));
    assert!(s.contains("palette=false"));
    let mut scan = f.clone();
    scan.pins[0].art = "scan-70daf1".into();
    assert!(scan.check().is_ok());
    assert!(scan.script().contains(r#"art="scan-70daf1""#));
    assert!(BRIDGE.contains(r#"["scan-70daf1"]"#));
    for invalid in ["../scan", "bad\"}", &"a".repeat(65)] {
        scan.pins[0].art = invalid.into();
        assert!(scan.check().is_err());
    }
    let mut bad = f.clone();
    bad.pins[0].color = 0x1000000;
    assert!(bad.check().is_err());
    bad = f.clone();
    bad.pins[0].sprite = "blip_\"}".into();
    assert!(bad.check().is_err());
    f.seq.push('"');
    assert!(f.check().is_err());
    let path = std::env::temp_dir().join(format!(
        "vm-feed-{}-{}",
        std::process::id(),
        super::super::now_ms()
    ));
    fs::create_dir(&path).unwrap();
    install(&path, Some(&s)).unwrap();
    install(&path, Some(&s)).unwrap();
    let bridge = path.join("vicemeridian_beta.luau");
    let edited = format!("{BRIDGE}\n-- custom");
    fs::write(&bridge, &edited).unwrap();
    assert!(install(&path, Some(&s)).is_err());
    assert!(install(&path, None).is_err());
    assert_eq!(fs::read_to_string(&bridge).unwrap(), edited);
    fs::write(&bridge, BRIDGE).unwrap();
    let feed = path.join("vicemeridian_beta_feed.luau");
    fs::write(&feed, b"-- user").unwrap();
    assert!(install(&path, None).is_err());
    assert!(install(&path, Some(&s)).is_err());
    assert_eq!(fs::read(&feed).unwrap(), b"-- user");
    fs::write(&feed, &s).unwrap();
    install(&path, None).unwrap();
    fs::remove_dir(&path).unwrap();
}

#[test]
fn failed_manifest_change_preserves_the_verified_pair() {
    let path = std::env::temp_dir().join(format!(
        "vm-feed-rollback-{}-{}",
        std::process::id(),
        super::super::now_ms()
    ));
    fs::create_dir(&path).unwrap();
    let feed = path.join("vicemeridian_beta_feed.luau");
    let manifest = path.join("vicemeridian_beta.sha256");
    let first = frame().script();
    let second = first.replace("cafebabe00112233", "cafebabe00112234");
    let fail = |_: &Path, _: Option<&[u8]>| Err("locked".to_string());

    assert_eq!(
        install_with_manifest(&path, Some(&first), fail),
        Err("locked".into())
    );
    assert!(!feed.exists() && !manifest.exists());
    install(&path, Some(&first)).unwrap();
    let hash = fs::read(&manifest).unwrap();
    for packet in [Some(second.as_str()), None] {
        assert_eq!(
            install_with_manifest(&path, packet, fail),
            Err("locked".into())
        );
        assert_eq!(fs::read_to_string(&feed).unwrap(), first);
        assert_eq!(fs::read(&manifest).unwrap(), hash);
    }
    install(&path, Some(&second)).unwrap();
    assert_eq!(fs::read_to_string(&feed).unwrap(), second);
    install(&path, None).unwrap();
    fs::remove_dir(&path).unwrap();
}

#[test]
fn rollback_never_replaces_an_intervening_edit() {
    let path = std::env::temp_dir().join(format!(
        "vm-feed-edit-{}-{}",
        std::process::id(),
        super::super::now_ms()
    ));
    fs::create_dir(&path).unwrap();
    let feed = path.join("vicemeridian_beta_feed.luau");
    let manifest = path.join("vicemeridian_beta.sha256");
    let packet = frame().script();
    install(&path, Some(&packet)).unwrap();
    let hash = fs::read(&manifest).unwrap();
    let next = packet.replace("cafebabe00112233", "cafebabe00112234");
    for change in [Some(next.as_str()), None] {
        for edited in [&feed, &manifest] {
            let result = install_with_manifest(&path, change, |_, _| {
                fs::write(edited, b"-- custom").unwrap();
                Err("locked".to_string())
            });
            assert_eq!(result, Err("ViceMeridian · file conflict".into()));
            assert_eq!(fs::read(edited).unwrap(), b"-- custom");
            assert!(install(&path, Some(&packet)).is_err());
            assert!(install(&path, None).is_err());
            assert_eq!(fs::read(edited).unwrap(), b"-- custom");
            fs::write(&feed, &packet).unwrap();
            fs::write(&manifest, &hash).unwrap();
        }
    }
    install(&path, None).unwrap();
    fs::remove_dir(&path).unwrap();
}

#[cfg(windows)]
#[test]
fn sharing_violation_preserves_the_windows_error_for_retry() {
    use std::os::windows::fs::OpenOptionsExt;
    let path = std::env::temp_dir().join(format!(
        "vm-feed-locked-{}-{}",
        std::process::id(),
        super::super::now_ms()
    ));
    fs::create_dir(&path).unwrap();
    let packet = frame().script();
    install(&path, Some(&packet)).unwrap();
    for file in [
        "vicemeridian_beta.luau",
        "vicemeridian_beta_feed.luau",
        "vicemeridian_beta.sha256",
    ] {
        let lock = fs::OpenOptions::new()
            .read(true)
            .share_mode(0)
            .open(path.join(file))
            .unwrap();
        let error = install(&path, Some(&packet)).unwrap_err();
        assert!(error.contains("os error 32"), "{error}");
        drop(lock);
        install(&path, Some(&packet)).unwrap();
    }
    install(&path, None).unwrap();
    fs::remove_dir(&path).unwrap();
}

#[test]
fn obs_only_serves_known_routes_and_local_host() {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let addr = listener.local_addr().unwrap();
    let state = Mutex::new(serde_json::to_vec(&frame()).unwrap());
    let host = addr.to_string();
    for (method, domain, path, status, contains) in [
        ("GET", host.as_str(), "/abc/map", "200", "<canvas"),
        ("GET", host.as_str(), "/abc/state.json", "200", "cafebabe"),
        ("GET", host.as_str(), "/abc/../other", "404", ""),
        ("GET", host.as_str(), "/state.json", "404", ""),
        ("GET", "external.host", "/abc/state.json", "404", ""),
        ("POST", host.as_str(), "/abc/state.json", "404", ""),
    ] {
        let mut socket = TcpStream::connect(addr).unwrap();
        write!(socket, "{method} {path} HTTP/1.1\r\nHost: {domain}\r\n\r\n").unwrap();
        let (mut client, _) = listener.accept().unwrap();
        request(&mut client, &host, "/abc/", &state).unwrap();
        drop(client);
        let mut response = String::new();
        socket.read_to_string(&mut response).unwrap();
        assert!(response.starts_with(&format!("HTTP/1.1 {status}")));
        assert!(response.contains(contains));
        assert!(!response.contains("Access-Control-Allow-Origin"));
    }
}
#[test]
fn release_uses_existing_profile_and_leaves_separate_profiles_alone() {
    let base = std::env::temp_dir().join(format!(
        "vm-profile-{}-{}",
        std::process::id(),
        super::super::now_ms()
    ));
    let exe = base.join("ViceMeridian.exe");
    let roaming = base.join("roaming");
    let installed = roaming.join("ViceMeridian");
    let portable = base.join("profile");
    let isolated = base.join("profile-beta");
    for dir in [&installed, &portable, &isolated] {
        fs::create_dir_all(dir).unwrap();
        fs::write(dir.join("progreso.json"), dir.to_string_lossy().as_bytes()).unwrap();
    }
    assert_eq!(super::super::profile_dir(&exe, &roaming, false), installed);
    assert_eq!(super::super::profile_dir(&exe, &roaming, true), portable);
    let flag = base.join("portable.flag");
    fs::write(&flag, "2.1.23").unwrap();
    assert_eq!(super::super::profile_dir(&exe, &roaming, false), portable);
    fs::remove_file(flag).unwrap();
    for dir in [&installed, &portable, &isolated] {
        let file = dir.join("progreso.json");
        assert_eq!(fs::read_to_string(&file).unwrap(), dir.to_string_lossy());
        fs::remove_file(file).unwrap();
        fs::remove_dir(dir).unwrap();
    }
    fs::remove_dir(roaming).unwrap();
    fs::remove_dir(base).unwrap();
}
