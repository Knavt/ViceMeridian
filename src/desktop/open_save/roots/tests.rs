use super::*;
use crate::open_save::tests::put;
use std::collections::HashSet;

const PROVIDER: &str = "000900000001ABCD/00000000-0000-0000-0000-00007952987a";
fn slot(saves: &Path) -> PathBuf {
    saves.join(PROVIDER).join("SARC0015~0102030405060708")
}

#[test]
fn different_launchers_same_slot_and_multiple_discovery_routes() {
    let tmp = env::temp_dir();
    let base = tmp.join(format!(
        "vm-save-roots-{:016x}",
        RandomState::new().hash_one(Instant::now())
    ));
    fs::create_dir(&base).unwrap();
    let roaming = base.join("Roaming");
    let local = base.join("Local");
    let games = base.join("Games");
    let original = roaming.join("app.skuza.vodka/data/7952987A/saves");
    let moved = base.join("Новая папка");
    let portable = games.join("LarpCity/Larp");
    let homes = [
        original.clone(),
        roaming.join("app.vglalala.vodka-rdna/data/7952987A/saves"),
        local.join("victory/data/7952987A/saves"),
        local.join("CNF-Larp-Community/data/7952987A/saves"),
        local.join("larp/data/7952987A/saves"),
        local.join("JustCity/data/7952987A/saves"),
        local.join("Leonida/d3d12/data/7952987A/saves"),
        local.join("VictoryX/game/data/7952987A/saves"),
        local.join("longroad/data/7952987A/saves"),
        local.join("NewProject/data/7952987A/saves"),
        base.join("LocalLow/darner/data/7952987A/saves"),
        moved.join("data/7952987A/saves"),
        portable.join("data/7952987A/saves"),
        games.join("TEQUILA 1/runner/data/7952987A/saves"),
    ];
    fs::create_dir_all(local.join("darner")).unwrap();
    fs::write(
        local.join("darner/folders.txt"),
        format!("\u{feff}DARNER_HOME = \"{}\"\r\n", moved.display()),
    )
    .unwrap();
    for (i, home) in homes.iter().enumerate() {
        put(
            &slot(home),
            "v12",
            "SARC0015",
            format!("{{\"slot\":{i}}}").as_bytes(),
        );
    }
    fs::create_dir_all(portable.join("bin")).unwrap();
    put(
        &slot(&games.join("backup/archived/data/7952987A/saves")),
        "v5",
        "SARC0015",
        b"{}",
    );
    put(
        &slot(&local.join("notgta/data/7952987B/saves")),
        "v5",
        "SARC0015",
        b"{}",
    );
    let mut search = Search::default();
    search.app_data(Some(&roaming), Some(&local));
    search.children(&games, false);
    assert_eq!(search.0.len(), homes.len(), "{:?}", search.0);
    for dir in [
        portable.clone(),
        portable.join("bin"),
        portable.join("data"),
        portable.join("data/7952987A"),
        homes[12].clone(),
        slot(&homes[12]).join("v12"),
    ] {
        let mut chosen = Search::default();
        chosen.selected(&dir);
        assert_eq!(chosen.0.len(), 1, "{}", dir.display());
        assert_eq!(key(&chosen.0[0].path), key(&homes[12]));
        search.selected(&dir);
    }
    search.selected(&original);
    assert_eq!(search.0.len(), homes.len());
    let list: Vec<_> = search.0.iter().flat_map(|r| scan(r, None)).collect();
    assert_eq!(list.len(), homes.len());
    assert_eq!(
        list.iter()
            .map(|s| &s.info.id)
            .collect::<HashSet<_>>()
            .len(),
        list.len()
    );
    let old_id = format!("vodka-{:016x}", hash(&slot(&original)));
    assert_eq!(list[0].info.id, old_id);
    for s in &list {
        let selected: Vec<_> = search
            .0
            .iter()
            .flat_map(|r| scan(r, Some(&s.info.id)))
            .collect();
        assert_eq!(selected.len(), 1);
        assert_eq!(selected[0].path, s.path);
        assert!(read_checked(s, &s.info.stamp).unwrap().starts_with(b"{"));
    }
    let extra = homes[2].join("0009000000000001/default/SARC0001");
    fs::create_dir_all(&extra).unwrap();
    fs::write(extra.join("Save%20Game%20Data"), b"ASAV").unwrap();
    let root = Root::new(homes[2].clone());
    let v = scan(&root, None);
    assert_eq!(v.len(), 2);
    assert_eq!(v[0].info.format, "asav");
    assert!(read_checked(&v[0], &v[0].info.stamp).is_err());
    put(&extra, "v0", "SARC0001", b"{}");
    assert_eq!(scan(&root, None)[0].info.format, "asav");
    put(&extra, "v2", "SARC0001", b"JSAV");
    assert_eq!(scan(&root, None)[0].info.format, "jsav");
    assert_eq!(base.parent(), Some(tmp.as_path()));
    assert!(leaf(&base).starts_with("vm-save-roots-"));
    fs::remove_dir_all(&base).unwrap();
}
