# Desktop collections

Revision 1 combines the original 4,926 locations with 9,418 Open GTA 6 Map entries at startup. The clean catalog contains 13,526 locations after 804 cross-catalog matches and 14 safe and code pairs. Existing local notes, photos and position edits can prevent a merge. Both IDs are saved for checked pairs. Each pair counts once on the map.

Revision 2 adds 812 points. Its first pass merged 217 reviewed pairs, consolidated 75 identical service rows, redirected two duplicate IDs and withdrew one record. Together with revision 1, that accounts for 1,112 aliases.

On 26 December 2026, [310 additional pairs](../../docs/marker-merges.tsv) were added to the `duplicates` table in [revision2.json](../../data/revision2.json). A clean profile now has 1,422 aliases and 13,733 locations before the pack. The v2.2 pack adds 29 locations and adjusts 409 positions, bringing the [total](../../data/catalog.lock.json) to 13,762 across 87 categories. The version stays at v2.2.

Each reviewed pair maps an old ID to a primary marker. Both IDs remain valid. A local position edit, note or photo on either marker keeps that pair separate. The [catalog review](../../docs/marker-updates.md) documents the evidence and the limits of the checks. See also [CATALOG-RU.md](CATALOG-RU.md) and [test-revision.mjs](test-revision.mjs).

Run from src/desktop with Node. The optional report contains public marker IDs, distances in metres and the decision reason. Omit the arguments for catalog and tracker tests alone.

    node test-collections.mjs path/to/copy-of-progress.json ../../.build/merge-audit.json

Review 1,062 candidates before changing the rules, particularly the four kit-distance cases. Matching equipment can occur at distinct locations. Only available reference images from the local data pack are included.

The desktop worker starts with the map. There are 2,003 direct mappings after merging. Collection flags cover 1,344 pins, activity statistics cover 530 and inventory checks cover 129. Inventory confirms ownership only. A kit containing several weapons requires every one of them. The separate inventory.json bindings keep item ownership independent of the catalog merge.

Use **Game connection → Install / repair** to update VISE scripts after updating the app. The old scripts are backed up. For ordinary pickups with no direct mapping, a changed counter and one matching candidate within 15 m are required. Hidden categories still sync.

SCOOP and yellow boxes have a separate live check. The tracker reads an object's model, position and fully looted state twice. Only a single matching pin within 8 m of a fresh opening or 4 m of an already searched object qualifies. Grouped and ambiguous markers remain manual. In the vehicle requests category, 19 Randy models have a delivery check based on the driver and a one-step increase in the delivery counter. An ordinary vehicle spawn, proximity, a card inside a box or an item listed as potential loot never satisfies these rules. Past actions are not replayed across sessions. Use separate profiles for separate saves.

The new live checks have been tested with simulated native responses and public coordinate data. They still need in-game verification. [Evidence, coverage and tests in Russian](../../docs/progress.md).

## Sources

- [Open GTA 6 Map](https://github.com/fbritoferreira/gta6/tree/f08124aacf6ef06dd80ea9f821b279fe6a6b4430) by fbritoferreira and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted catalog with translated labels, category mappings, terrain heights and cross-source matching.
- [GTAVIMap Native](https://github.com/sizzlins/gtavimap-native/tree/3b91766f8488260a23d8b01625cd22377a92a838) by sizzlins, MIT. Adapted telemetry and stats bridge. See tracker/LICENSE and tracker/THIRD_PARTY_NOTICES.md for upstream credits. Upstream feature descriptions apply to that project.
- Mapping references include GTAVIMap (jeanropke), LootGoblinTracker (Matotoru) and gta6-hash-database (NotHGM).
