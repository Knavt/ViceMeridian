# Desktop collections

The [catalog](../../docs/marker-updates.md) combines the original map, Open GTA 6 Map and subsequent corrections. Each reviewed pair maps an old ID to a primary marker. Both IDs still work. An edit on a retired marker can keep it separate. Editing a current marker does not restore its duplicates.

The [merge list](../../docs/marker-merges.tsv) contains 1,071 pairs. Another [660 records](../../docs/reviewed-sites.tsv) map to verified locations. Including other historical links, there are 2,867 aliases.

The [catalog](../../data/catalog.lock.json) contains **12,159 locations across 70 source categories**. The interface groups them into 68 categories, with 67 visible by default. Progress excludes 946 reference points and counts 593 card locations as 480 unique editions. That leaves **11,100 progress goals**.

Run the following tests from `src/desktop` with Node to check the original merge, the current revision and the direct mappings.

    node test-collections.mjs
    node test-revision.mjs
    node test-coverage.mjs

For an optional report on the original merge, pass a copy of the progress file and an output path. The report contains public marker IDs, distances in metres and the decision reason.

    node test-collections.mjs path/to/copy-of-progress.json ../../.build/merge-audit.json

The initial review covered 1,062 candidates. Check the four kit-distance cases before changing the matching rules. Matching equipment can occur at distinct locations. Only available reference images from the local data pack are included.

The desktop worker starts with the map. Direct mappings cover **2,066 distinct pins**. Collection flags cover 1,392 pins, activity statistics cover 546 and inventory checks cover 129. The Crabshack VF5 SMG pickup (`og6_weapon-spawn-024`) and inventory entry (`uw_sec_smg_blood`) share the same game identifier, `2644608695` in decimal or `9da186b7` in hex. [The coverage test](test-coverage.mjs) checks that both resolve to one pin. Inventory therefore adds 128 distinct pins. It confirms ownership only. A kit containing several weapons requires every one of them. The separate [inventory bindings](tracker/inventory.json) keep item ownership independent of the catalog merge.

Use **Settings → Game → Install / repair** to update VISE scripts after updating the app. The old scripts are backed up. For ordinary pickups with no direct mapping, a changed counter and one matching candidate within 15 m are required. Hidden categories still sync.

SCOOP and yellow boxes have a separate live check. The tracker reads an object's model, position and fully looted state twice. Only a single matching pin within 8 m of a fresh opening or 4 m of an already searched object qualifies. Grouped and ambiguous markers remain manual. In the vehicle requests category, 19 Randy models have a delivery check based on the driver and a one-step increase in the delivery counter. An ordinary vehicle spawn, proximity, a card inside a box or an item listed as potential loot never satisfies these rules. Past actions are not replayed across sessions. Use separate profiles for separate saves.

Simulated openings at public reference coordinates matched 375 SCOOP pins and 786 yellow box pins. The separate pass for previously searched objects matched 375 and 767 respectively. These sets overlap. The checks still need in-game verification. [Evidence, coverage and tests in Russian](../../docs/progress.md).

Use **Profiles** to select a playthrough and **Saves** to review local slots, open JSAV v3 or JSON files, and recorded VISE events. The manual folder list is shared across profiles on the PC. One playthrough can watch several local slots. Only the active profile receives updates. Protected ASAV slots are listed by format. Load the save in the game to sync through VISE. [Slot discovery and import rules in Russian](../../docs/save-import.md).

## Sources

- Original map resources and reference images come from the Leonida Map dataset. Additional coordinates were checked against [Leonida Map 3.1.1](https://github.com/ShikoMT/leonida-map-gtavi/releases/tag/v3.1.1).
- [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) by fbritoferreira and contributors supplies additional markers and safe hints under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). ViceMeridian adapts the [source data](https://github.com/fbritoferreira/gta6/tree/f08124aacf6ef06dd80ea9f821b279fe6a6b4430) by converting coordinates, reconciling markers across maps, translating labels, matching categories, adding terrain heights and creating overlays.
- Place, street, character and inventory labels use selected entries from the [game localization tables](https://github.com/psviethoa/gta6-text-lang/tree/932ac7cd076d67017eab4272c4fa7429243da638) for Xbox 1.0.2.1, extracted by CyberLeek.
- Mapping references include [GTAVIMap](https://jeanropke.github.io/GTAVIMap/) by jeanropke, including its [safe hints](https://jeanropke.github.io/GTAVIMap/locales/en.json), [LootGoblinTracker](https://github.com/Matotoru/LootGoblinTracker) by Matotoru and [gta6-hash-database](https://github.com/NotHGM/gta6-hash-database) by NotHGM.
- The separate gameplay checklist uses target counts from the [PowerPyx completion guide](https://www.powerpyx.com/gta-6-100-completion-checklist-guide/).
- The telemetry and statistics integration adapts [GTAVIMap Native](https://github.com/sizzlins/gtavimap-native/tree/3b91766f8488260a23d8b01625cd22377a92a838) by sizzlins. See the [MIT license](tracker/LICENSE) and [third-party notices](tracker/THIRD_PARTY_NOTICES.md).
- [WebView2 Loader](https://aka.ms/webview2) by Microsoft Corporation.
- Three.js r160, Copyright 2010-2023 Three.js Authors, MIT license.

Game and product names belong to their respective owners.
