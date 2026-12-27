# Desktop collections

Revision 1 combines the original 4,926 locations with 9,418 Open GTA 6 Map entries at startup. The clean catalog contains 13,526 locations after 804 cross-catalog matches and 14 safe and code pairs. Existing local notes, photos and position edits can prevent a merge. Both IDs are saved for checked pairs. Each pair counts once on the map.

Revision 2 adds 812 points. Its first pass merged 217 reviewed pairs, consolidated 75 identical service rows, redirected two duplicate IDs and withdrew one record. Together with revision 1, that accounts for 1,112 aliases.

The `duplicates` table in [revision2.json](../../data/revision2.json) lists [1,071 reviewed pairs](../../docs/marker-merges.tsv). The `sites` table connects [640 further records](../../docs/reviewed-sites.tsv) to verified locations. A clean profile has 2,797 aliases and 12,204 locations before the pack. The v2.5 pack contains 29 entries, adds 27 distinct locations and adjusts 2,411 positions, bringing the [total](../../data/catalog.lock.json) to **12,231 locations across 70 source categories**.

The app preserves progress and personal edits. The 2.2 interface redistributes the catch-all layer across the other 69 categories. Of the 12,231 places, 944 are reference points. The 593 card locations count as 480 editions, leaving 11,174 progress goals.

Each reviewed pair maps an old ID to a primary marker. Both IDs remain valid. A local position edit, note or photo on either marker keeps that pair separate. The [catalog review](../../docs/marker-updates.md) documents the evidence and the limits of the checks. See also [CATALOG-RU.md](CATALOG-RU.md) and [test-revision.mjs](test-revision.mjs).

Run the following tests from `src/desktop` with Node to check the original merge, the current revision and the direct mappings.

    node test-collections.mjs
    node test-revision.mjs
    node test-coverage.mjs

For an optional report on the original merge, pass a copy of the progress file and an output path. The report contains public marker IDs, distances in metres and the decision reason.

    node test-collections.mjs path/to/copy-of-progress.json ../../.build/merge-audit.json

The initial review covered 1,062 candidates. Check the four kit-distance cases before changing the matching rules. Matching equipment can occur at distinct locations. Only available reference images from the local data pack are included.

The desktop worker starts with the map. Direct mappings cover **2,047 distinct pins**. Collection flags cover 1,373 pins, activity statistics cover 546 and inventory checks cover 129. The Crabshack VF5 SMG pickup (`og6_weapon-spawn-024`) and inventory entry (`uw_sec_smg_blood`) share the same game identifier, `2644608695` in decimal or `9da186b7` in hex. [The coverage test](test-coverage.mjs) checks that both resolve to one pin. Inventory therefore adds 128 distinct pins. It confirms ownership only. A kit containing several weapons requires every one of them. The separate [inventory bindings](tracker/inventory.json) keep item ownership independent of the catalog merge.

Use **Settings → General → Game → Install / repair** to update VISE scripts after updating the app. The old scripts are backed up. For ordinary pickups with no direct mapping, a changed counter and one matching candidate within 15 m are required. Hidden categories still sync.

SCOOP and yellow boxes have a separate live check. The tracker reads an object's model, position and fully looted state twice. Only a single matching pin within 8 m of a fresh opening or 4 m of an already searched object qualifies. Grouped and ambiguous markers remain manual. In the vehicle requests category, 19 Randy models have a delivery check based on the driver and a one-step increase in the delivery counter. An ordinary vehicle spawn, proximity, a card inside a box or an item listed as potential loot never satisfies these rules. Past actions are not replayed across sessions. Use separate profiles for separate saves.

The map has 434 SCOOP pins and 1,150 yellow box pins. Simulated openings at public reference coordinates matched 375 SCOOP pins and 786 yellow box pins. The separate pass for previously searched objects matched 375 and 767 respectively. These sets overlap. The checks still need in-game verification. [Evidence, coverage and tests in Russian](../../docs/progress.md).

Use **Profiles** to select a playthrough and **Import** to review local slots, open JSAV v3 or JSON files, and recorded VISE events. The manual folder list is shared across profiles on the PC. Each profile can watch one source. Only the active profile receives updates. Protected ASAV slots are listed by format. Load the save in the game to sync through VISE. [Slot discovery and import rules in Russian](../../docs/save-import.md).

## Sources

- [Open GTA 6 Map](https://github.com/fbritoferreira/gta6/tree/f08124aacf6ef06dd80ea9f821b279fe6a6b4430) by fbritoferreira and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted catalog with translated labels, category mappings, terrain heights and cross-source matching.
- [GTAVIMap Native](https://github.com/sizzlins/gtavimap-native/tree/3b91766f8488260a23d8b01625cd22377a92a838) by sizzlins, MIT. Adapted telemetry and stats bridge. See tracker/LICENSE and tracker/THIRD_PARTY_NOTICES.md for upstream credits. Upstream feature descriptions apply to that project.
- Mapping references include GTAVIMap (jeanropke), LootGoblinTracker (Matotoru) and gta6-hash-database (NotHGM).
