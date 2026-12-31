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
