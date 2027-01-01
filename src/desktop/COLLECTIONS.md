# Desktop collections

The [catalog](../../docs/marker-updates.md) combines the original map, Open GTA 6 Map and subsequent corrections. Each reviewed pair maps an old ID to a primary marker. Both IDs still work. An edit on a retired marker can keep it separate. Editing a current marker does not restore its duplicates.

The [merge list](../../docs/marker-merges.tsv) contains 1,071 pairs. Another [660 records](../../docs/reviewed-sites.tsv) map to verified locations. Including other historical links, there are 2,811 aliases.

Before the v2.5 pack, a new profile has 12,205 locations. The pack adds 10 distinct locations and adjusts 2,407 positions. The [result](../../data/catalog.lock.json) is **12,215 locations across 70 source categories**.

The interface groups those locations into 68 categories. Of the 12,215 places, 943 are reference points. The 593 card locations count as 480 editions, leaving 11,159 progress goals.

Run the following tests from `src/desktop` with Node to check the original merge, the current revision and the direct mappings.

    node test-collections.mjs
    node test-revision.mjs
    node test-coverage.mjs

For an optional report on the original merge, pass a copy of the progress file and an output path. The report contains public marker IDs, distances in metres and the decision reason.

    node test-collections.mjs path/to/copy-of-progress.json ../../.build/merge-audit.json

The initial review covered 1,062 candidates. Check the four kit-distance cases before changing the matching rules. Matching equipment can occur at distinct locations. Only available reference images from the local data pack are included.

The desktop worker starts with the map. Direct mappings cover **2,046 distinct pins**. Collection flags cover 1,372 pins, activity statistics cover 546 and inventory checks cover 129. The Crabshack VF5 SMG pickup (`og6_weapon-spawn-024`) and inventory entry (`uw_sec_smg_blood`) share the same game identifier, `2644608695` in decimal or `9da186b7` in hex. [The coverage test](test-coverage.mjs) checks that both resolve to one pin. Inventory therefore adds 128 distinct pins. It confirms ownership only. A kit containing several weapons requires every one of them. The separate [inventory bindings](tracker/inventory.json) keep item ownership independent of the catalog merge.

Use **Settings → Game → Install / repair** to update VISE scripts after updating the app. The old scripts are backed up. For ordinary pickups with no direct mapping, a changed counter and one matching candidate within 15 m are required. Hidden categories still sync.

SCOOP and yellow boxes have a separate live check. The tracker reads an object's model, position and fully looted state twice. Only a single matching pin within 8 m of a fresh opening or 4 m of an already searched object qualifies. Grouped and ambiguous markers remain manual. In the vehicle requests category, 19 Randy models have a delivery check based on the driver and a one-step increase in the delivery counter. An ordinary vehicle spawn, proximity, a card inside a box or an item listed as potential loot never satisfies these rules. Past actions are not replayed across sessions. Use separate profiles for separate saves.

The map has 434 SCOOP pins and 1,142 yellow box pins. Simulated openings at public reference coordinates matched 375 SCOOP pins and 786 yellow box pins. The separate pass for previously searched objects matched 375 and 767 respectively. These sets overlap. The checks still need in-game verification. [Evidence, coverage and tests in Russian](../../docs/progress.md).

Use **Profiles** to select a playthrough and **Saves** to review local slots, open JSAV v3 or JSON files, and recorded VISE events. The manual folder list is shared across profiles on the PC. One playthrough can watch several local slots. Only the active profile receives updates. Protected ASAV slots are listed by format. Load the save in the game to sync through VISE. [Slot discovery and import rules in Russian](../../docs/save-import.md).

## Sources

- [Open GTA 6 Map](https://github.com/fbritoferreira/gta6/tree/f08124aacf6ef06dd80ea9f821b279fe6a6b4430) by fbritoferreira and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted catalog with translated labels, category mappings, terrain heights and cross-source matching.
- [GTAVIMap Native](https://github.com/sizzlins/gtavimap-native/tree/3b91766f8488260a23d8b01625cd22377a92a838) by sizzlins, MIT. Adapted telemetry and stats bridge. See tracker/LICENSE and tracker/THIRD_PARTY_NOTICES.md for upstream credits. Upstream feature descriptions apply to that project.
- Mapping references include GTAVIMap (jeanropke), LootGoblinTracker (Matotoru) and gta6-hash-database (NotHGM).
