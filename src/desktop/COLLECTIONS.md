# 2.1.0 • Desktop collections

Revision 1 combines the original 4,926 locations with 9,418 Open GTA 6 Map entries at startup. The clean catalog contains 13,526 locations after 804 cross-catalog matches and 14 safe and code pairs. Existing local notes, photos and position edits can prevent a merge. Both IDs are saved for checked pairs. Each pair counts once on the map.

Revision 2 adds 225 points, 199 reviewed merges (including the Pelican Valley lab and Vanessa’s garage) and 75 identical service rows consolidated for 13,477 locations. The v2.1 data pack adds 29 locations and adjusts 408 positions, bringing the clean total to 13,506. See CATALOG-RU.md and test-revision.mjs.

Run from src/desktop with Node. The optional report contains public marker IDs, distances in metres and the decision reason. Omit the arguments for catalog and tracker tests alone.

    node test-collections.mjs path/to/copy-of-progress.json ../../.build/merge-audit.json

Review 1,062 candidates before changing the rules, particularly the four kit-distance cases. Matching equipment can occur at distinct locations. Only available reference images from the local data pack are included.

The desktop worker starts with the map. Collection counts come from read-only game telemetry. VISE scripts/leonida_stats.luau provides additional inventory and activity checks. The installer preserves an existing stats script. The worker ignores stale statistics from earlier sessions. Category visibility never gates collection checks. A nearby player alone does not count. Unmapped pickup events require a changed counter and one matching candidate within 15 m. The former external watcher is unnecessary for this build.

## Sources

- [Open GTA 6 Map](https://github.com/fbritoferreira/gta6/tree/f08124aacf6ef06dd80ea9f821b279fe6a6b4430) by fbritoferreira and contributors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted catalog with translated labels, category mappings, terrain heights and cross-source matching.
- [GTAVIMap Native](https://github.com/sizzlins/gtavimap-native/tree/3b91766f8488260a23d8b01625cd22377a92a838) by sizzlins, MIT. Adapted telemetry and stats bridge. See tracker/LICENSE and tracker/THIRD_PARTY_NOTICES.md for upstream credits. Upstream feature descriptions apply to that project.
- Mapping references include GTAVIMap (jeanropke), LootGoblinTracker (Matotoru) and gta6-hash-database (NotHGM).
