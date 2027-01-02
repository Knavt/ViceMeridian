# ViceMeridian

## 3.0.0 · Windows x64

### A new view of Vice City

The county tabs, route planner and window controls now share one slim title bar. Pink and indigo carry through the filters, journal and settings. The window has rounded corners on the desktop and fills the screen edge to edge when maximized.

![A 10.7 km route to nine trading cards in Vice City](docs/gallery/route.jpg)

### The cards and icons you know from GTA VI

Track **480 trading cards across 18 sets** in the album. Each card uses its in-game ID, so picking it up at any of its locations fills the same slot. Choose a missing edition to see where to look next.

The map includes **57 native GTA VI icons**, from the gold trading card to the meteorite. With VISE, choose **GTA palette** for the game’s own icons and colours or **Match ViceMeridian** to carry the desktop markers into the game.

| Trading card album | Vice City after dark |
| --- | --- |
| ![Card sets and pickup photos](docs/gallery/album1.jpg) | ![Native map icons on the night map](docs/gallery/night.jpg) |

### 596 stops in 46.3 ms

The new Rust planner calculated our longest test route **9.9× faster**. It chose the same roads and the same order of stops. Change a filter mid-route and ViceMeridian drops the old calculation, keeping the road network ready for the next trip.

| Stops | JavaScript | Rust | Speedup |
| ---: | ---: | ---: | ---: |
| 14 | 71.1 ms | 16.5 ms | **4.3×** |
| 120 | 296.4 ms | 77.7 ms | **3.8×** |
| 596 | 458.5 ms | 46.3 ms | **9.9×** |

*Median of seven runs after two warm-ups on the same 27,546 road segments. Times cover route calculation only.*

Move a GPS destination by hand and ViceMeridian checks the terrain height in the background. The marker stays visible on the 3D map without changing the altitude sent to the game.

### Update from the map

Open **Settings → General → Check updates**. When a new version is available, select **Update and restart**. ViceMeridian downloads just the app, verifies its SHA-256 checksum and saves your progress before restarting. Your offline map, photos and profiles stay in place. The previous executable stays in the app folder for rollback.

If you installed the first build of 3.0.0, run the refreshed Setup or replace the standalone EXE once. Both builds share the same version number.

## 2.2.18 · Windows x64

- Reviewed 46 disputed markers. Corrected positions or heights for 37 of them and aligned four related markers. The two Manatee parking entrances now have distinct labels and GPS heights.
- Moved the ICEGEM and Covgari job codes to the actual safes. The stores keep their own markers, and the codes are still specific to Yasmani’s jobs.
- Added 17 two-way links between related places. Jump from a mural to the photo spot, a landmark to its WAiNK scan, or the police garage to the Infernus. Each marker keeps its own notes and progress.
- Updated clues for the five-mural contest, the three Waning Sands notes and several landmarks. The garage marker stays visible above the roof while GPS targets the note inside.

## 2.2.17 · Windows x64

- Corrected 17 reading markers and their heights. The tracker now distinguishes magazines and comics on nearby shelves, including Body Copy and Remote Strike. Seven previously missed pickups now register, and four no longer mark a different title.
- A nearby event with an unrelated counter can no longer mark a collectible that has its own game ID. This also covers old map aliases and manual imports.
- Importing a VISE snapshot now includes confirmed card editions. A shared title without a location no longer grants a specific copy of The Johnsons.
- The chapter filter now shows all 99 main missions under their chapters. Search also lists matching markers under their secondary categories, additional subgroups and door codes.

## 2.2.16 · Windows x64

- An open marker now shows a new find immediately after a tracker or phone update. You can keep typing a note without losing focus. With **Hide found** on, a confirmed card also closes the open pin for another location of the same edition.
- Fixed score detection at three basketball hoops. Two outdated tracker coordinates caused missed shots and made both ends of one court look like the same target. The map pins were already in the right places.
- An old marker window can no longer delete a different personal pin after a sync or clear a newer GPS destination.
- Rapid waypoint changes now ignore delayed replies for earlier destinations. On routes that start at a pin, collecting the next card elsewhere advances the route for that edition. Personal routes still follow the exact pins you picked.
- When several launchers are open, the tracker prefers a recent VISE session over an older log. Switching saves no longer assigns a shared pickup to a nearby pin when another counter drops.
- Preserved matching inventory and collectible evidence between scans. A temporary loss of memory access no longer drops a confirmed VISE loot event.

## 2.2.15 · Windows x64

- Fixed missing collectible marks when a launcher such as Tequila could send GPS updates but Windows blocked access to the game's memory. Update the VISE scripts in **Settings → Game** to enable the fix.
- The tracker now checks 1,405 individual game counters through VISE, including all 480 card editions. It waits for two matching scans before adding confirmed finds, so items you picked up earlier can appear automatically.
- A missing counter never clears a mark. Manual marks and exclusions stay intact, and catching up on earlier pickups leaves your GPS destination in place.

## 2.2.14 · Windows x64

- ViceMeridian now finds the active VISE folder when GTA VI runs through Tequila or another compatible launcher, including builds with a `Native` folder. Detection works across drives and accepts custom executable names.
- ViceMeridian keeps your manual VISE folder setting. If it cannot find the game, open **Settings → Game** and choose the game `.exe` or the VISE folder.
- Save discovery also checks the active installation. Each watched slot keeps its original link.

## 2.2.13 · Windows x64

- Corrected the game codes for all seven book swaps. The tracker can repair earlier automatic marks when the profile contains the pickup code. Manual marks and exclusions stay intact.
- The [database 20 review](docs/coordinates-20.tsv) covered 143 discrepancies, including the seven book swaps. We merged 50 duplicates, kept their old IDs, moved 32 pins and confirmed the original coordinates for 54 locations. The map now has 12,159 locations and 11,100 progress goals.
- Updated the positions of magazines, watches and crates. The [previous review](docs/coordinates-19.md) covers changes through revision 19.
- The [VISE script](mod/README.md) shows the code when you approach a safe. The hint disappears when you move away or the game confirms that the safe is open.

## 2.2.12 · Windows x64

- At the underwater Burg station, meteorite 092 is in the safe. Fragments 326 and 327 are beside the large rock on the seabed. Mark fragment 327 manually because its code appears more than once in saves. A unique pickup code lets the app move an earlier automatic mark to the safe. Manual finds and exclusions stay intact.
- Database 14 and the app correct the elevations of 22 underwater relics, 14 racer meeting points and seven crates. Updated the locations of Nancy’s garage, a sunken car and the deck at Freedom Raft camp.
- Revised the hints for landing zones, a banner and a tree carving. The ICEGEM and Covgari cards now specify which of Yasmani’s jobs each code applies to.
- The blue building by the basketball court has two pins, one for the box by the electrical panels and one for the phone box on the wall. The old third pin is available under unverified locations. The standard list contains 1,142 yellow crates. The map has 12,215 locations, 946 reference points and 11,156 progress goals.

## 2.2.11 · Windows x64

- Database 12 fixes 109 of 112 Ahol scan mappings, including Cone 344 and Container 415. Opening a playthrough moves only automatic marks with a saved game code. Manual marks, exclusions and entries without a code stay in place.
- In **Match ViceMeridian** mode, WAiNK scans use a framed eye icon. The mini-golf venue and its three challenges share a flag. If the game cannot display a custom icon, it uses its own. **GTA palette** restores the original game icons and colours. Reinstall the VISE scripts under **Settings → Game** after updating.
- At the waterwheel, switch between the Mario table and the block on the brick pillar. The pink Brianna Blue card is inside the house, just to the right of the chair. The mission list now separates Shirley’s two errands and clarifies where the scooter ride starts.
- Corrected hints in all four languages, including directions to magazines on towers. Hid 58 photos with misleading or unhelpful landmarks.

## 2.2.10 · Windows x64

- Search now sits above the list and filters it as you type. Clear the query to see the last selected section or row highlighted.
- The mission list now has two branches. The map groups the main story into five chapters and side missions into 25 stories and series. You can also select an individual story in the journal.
- Under **Settings → General**, you can show 150 older jump landmarks and two unverified forest locations. These pins are hidden by default and excluded from progress, game GPS and in-game icons. Your profile keeps existing marks and notes.
- Database 11 contains 12,215 locations. The updated interface tracks 11,157 progress goals.

## 2.2.9 · Windows x64

- Three mini-golf challenges and the separate Dino Golf venue now share one flag. Activity, wildlife, public service and transport icons were corrected across 368 locations.
- Game markers with the same position, height, sprite and colour share a single drawing. Each task keeps its own menu entry. Alternate locations of a trading card no longer crowd out other nearby stops.
- Mission cards at 213 locations explain when to skip an earlier clue, a finished mission or a missed pickup. Completing a mission leaves pickup progress unchanged.
- Database 11 has 12,215 locations and 11,159 progress goals. It adds 39 GPS heights, corrects the 3D pin at Frontier Adventure Golf and merges duplicate Grotti RSX and flamingo locations. Existing links and marks still work.
- A stale GPS reading after a pause no longer replaces a newly set destination or restores a cleared one.
- The VISE log reader resumes at the last byte read after an interruption. The bridge retries short file locks, restores the previous data if its checksum cannot be written and stops refreshing when pins, controls and alerts are all off.
- The account form has a single submit button. Closing settings during sign-in keeps the window closed.
- Enter saves a filter preset. Escape cancels a rename. Preset export also works in the paired phone browser.

## 2.2.8 · Windows x64

- Choose between [Lava.top](https://app.lava.top/vicemeridian) and [Hipolink](https://hipolink.net/vicemeridian) under Settings → General → Support me.

## 2.2.7 · Windows x64

- Added a [Support me](https://app.lava.top/vicemeridian) button to Settings → General in English, Russian, Simplified Chinese and Spanish. It opens Lava.top in your browser.

## 2.2.6 · Windows x64

- F7 and F8 now act on the latest filtered result in the map panel. Searching for a door code keeps your category selection. The radar skips completed card editions.
- You can retry rejected GPS commands. Switching to an adjacent target no longer clears the previous one by mistake.
- Switching profiles blocks stale updates from the phone. Deleted notes stay deleted, and restoring a backup preserves personal marker IDs and heights.
- Database 10 corrects the Russian names of four flight challenges, a car park and a jump, plus the district for the Jesús de Fuente card. All marker IDs stay the same.

## 2.2.5 · Windows x64

- Notes, photos, entrances and location checks now keep progress on a single pin after a restart. Manual unmarks survive duplicate entries in older profiles. Edits to retired pins stay intact.
- Routes respect destinations you set or clear in the game during a pause. The map follows waypoint moves of more than two metres.
- Select **All** in a group to clear its nested selections. Search now applies favourites and other advanced filters.

## 2.2.4 · Windows x64

- Notes, photos, entrances and location checks now keep updated marker coordinates across restarts. Fixed a bug that moved Pete’s mission back to the construction site. Manual positions take priority until you reset them to the current catalog location.
- Keep the local GPS beam on the map surface and send the object's height to the game. Ignore stale heights after a rollback to a different position.
- Opening a loot box no longer marks a nearby box by mistake. Database 9 adds five more 3D pin corrections, bringing the total since database 7 to 37 pin height corrections and 4,621 new in-game elevations.

## 2.2.3 · Windows x64

- Enable “Set route waypoint in game” to send the destination to GPS when you plan or rebuild a route. If the game is paused, the app waits for a fresh GPS reading.
- Reduced GPU use in the map panel, kept GPS messages above the buttons and added panel shortcuts to Help.
- Fixed nearest-pin selection for code locations and collection counts across multiple card sets. Search for a gang by name to find its bases.
- Corrected 56 names, one description and 81 map pin heights. Card series no longer appear as districts.
- Marked 12 more ATM groups in green. Of the 473 ATM pins, 133 include a towable machine and 340 are standard.

## 2.2.2 · Windows x64

- Aligned filter counts in one column. Expand a category with the arrow to select multiple items. Selections return when you reopen the app or load a saved preset.
- Grouped 43 locations by gang. Choose multiple groups to show their locations together.
- Combined 352 standard and 121 towable ATM pins in one category. Green towable ATM symbols appear above overlapping standard ATM symbols.
- The map now has 68 filter categories. The 12,220 locations and 11,164 progress goals are unchanged.

## 2.2.1 · Windows x64

- Updated 550 map labels and corrected 76 pin locations, including the Hotel Bello bar on Capri and the Kalinga .50 in the Black Eagle warehouse safe.
- Changed “container” to “crate” on 101 SCOOP pins, moved seven black boxes to Other boxes and added eight items to the Unique weapons filter.
- Merged 15 duplicate locations, including six safes. The map now shows 12,220 locations and 11,164 progress goals across 69 categories.

## 2.2.0 · Windows x64

- Open the pause map with Alt + M, search for a location and send a single GPS waypoint. Manual finds now advance the current route as well.
- Toggle a pin with a right-click. Right-click a category to review the number of new marks and save a backup before completing it.
- The map now distinguishes 12,231 locations from 11,174 progress goals. The 63 entries from Other appear in named categories with their existing IDs.
- Browse 480 card editions in the collection album, compare vehicles and track 39 gang operations separately from 96 loot items. Keep distinct playthroughs and preview local save imports.
- Fixed stacked map labels and kept the album inside the window at intermediate display heights.

## Earlier releases · Map, saves and performance

- The map has 13,536 markers and 1,648 aliases. A second review merged 226 more pairs. All 419 SCOOP containers retain their own IDs and progress.
- The app detects story saves in multiple launcher folders and lets you add a custom path. Protected ASAV slots still need live tracking.
- Shared map symbols use the available game icons and transparent SVGs. Marker cards keep location hints and show distance from the player when GPS is available. The GPS editor shows coordinates.
- Settings open on the current map even for legacy profiles. The update panel shows added and updated markers.
- The desktop app loads map geometry in the background, indexes nearby markers and compresses the bundled phone data.

## Local saves and live objectives

- [Save import](docs/save-import.md) now detects VODKA story slots and can watch a plain JSAV v3 file or a supported JSON file after confirmation. Protected ASAV slots are identified by their header. Load them in the game for live tracking.
- Review previously logged SCOOP searches, yellow crates and Randy deliveries before importing them into a playthrough. Old events never advance the game waypoint.
- The updated [VISE script](docs/progress.md) checks 25 objective counters and the story ending. Automated tests cover all 26 fields using simulated responses. Availability still needs verification in a live game.
- When GPS pauses, the map keeps the last position and time from the current game session for planning. Automatic waypoint changes require fresh GPS.

## Accounts and save import · 2026-12-26

- Optional [ViceNav accounts](docs/accounts.md) with per-playthrough sync, backups, conflict review and separate guest profiles.
- [Save import](docs/save-import.md) with local preview for collections, searched containers, inventory, activities, special vehicles and checklist counters.
- Corrected yellow box coverage in the reference audit by excluding phone records.

## Catalog v2.2 · 2026-12-26

- [13,762 markers](docs/marker-updates.md) across 87 categories in a fresh profile, including 419 SCOOP markers. The catalog version remains v2.2.
- [310 more duplicate pairs](docs/marker-merges.tsv) now share a marker, bringing the total to 1,422 aliases. Both IDs remain valid. Personal position edits, notes and photos keep affected pairs separate.
- The Frampton Islands bunker now has one marker at the northern entrance (`og6_easter-egg-064`, code `3612`). The floating garbage island west of Bobcat Key also has one marker. The landfill remains separate.
- [102 locations in the code filter](docs/safe-codes.md). Door and safe combinations now appear separately at Black Eagle.
- [Windows tracking](docs/progress.md) can recognize searched containers, 19 Randy deliveries and 11 more inventory matches. Update the VISE scripts. New action events were tested with simulated game responses.
- New palm icon and transparent SVG markers for the desktop map and ViceNav. Both builds verify the [same catalog](docs/catalog-sync.md).
- Windows releases include a replacement ViceMeridian.exe alongside Setup and Portable.

## [2.1.0](https://github.com/Knavt/ViceMeridian/releases/tag/v2.1.0) · 2026-12-23

- Right-click a pin to mark it found. Repeated clicks leave progress intact and dragging still rotates the camera. Undo from the card or history.
- Solid map controls, centred settings and localized shortcuts in all four languages.
- Fixed the code filter across both safe catalogs. Added seven location-specific entries, removed crossed-out numbers and corrected the Pelican Valley lab and Vanessa’s garage. See [source checks](docs/safe-codes.md).
- Reuse marker textures when filters change and projected pin positions on a stationary map.
- Compact safe and lockbox cards show the area and a read-only code. Photos, notes and location tools are under Details. Multiple combinations stay collapsed until opened.
- Marker cards now say “Add to route” or “Remove from route” based on the current selection.
- Combined 14 safe and code pairs and reconciled two matching records from the second catalog. Both safe filters show the same marker and share progress. Distinct codes stay separate.
- Removed the hover wheel. Click a stack to switch between overlapping pins inside the existing card using their map icons or arrow keys.
- Removed the tracking method line from marker cards. Automatic checks still run, and safe code alternatives are labeled in the code box.
- Added [in-game names and multilingual search](docs/localization.md) for mission markers, inventory, vehicles and character references. Original names remain searchable after a merge.
- Added private Here / Not here checks and JSON export. GPS position editing is opt-in. The waypoint button now reads “Mark in game”.
- Packed map geometry losslessly, from 143.2 MB to 41.3 MB. The viewer reads both VMG1 and legacy GM3D. Kept all reference images at their original quality.
- Reused previously searched descriptions and reduced idle rendering while keeping camera, GPS and input updates active.
- The 2D view now draws local geometry at every scale. It shares a projection with route lines and marker hit targets. Removed the day/night raster archives and their layer switch.
- Centered the county menu between the live status and route controls. Long GPS updates fit the available space.
- Matched 136 distinct place names and 391 streets across English, Russian, Simplified Chinese and Spanish using game text IDs. Fixed Russian place names in map hints and the county menu.
- [Day view](docs/screens/plan-day.png) · [Interchange detail](docs/screens/plan-close.png) · [Night view](docs/screens/plan-night.png)
- The update screen now uses the build number and version from the packaged app manifest. Setup and Portable share the same executable and offline data.

## [2.0.0](https://github.com/Knavt/ViceMeridian/releases/tag/v2.0.0) · 2026-12-21

### Map and navigation · 9

- Overlapping markers expand on hover at close zoom. Nearby pins can show a height difference. An estimate uses the map surface, while a measured position uses game Z.
- Location cards support favorites, coordinate review status and an optional independent entrance waypoint.

### Filters and search · 10

- County, district, chapter, tracking method, coordinates, favorites and missable objects can be combined with active categories. Save up to 40 named views.
- Recent search terms, common spellings, one-edit suggestions and direct safe code lookup.

### Progress · 11

- Category and county breakdowns, manual and automatic counts, remaining items, 300 recent changes and manual undo.
- Separate manual completion checklist with 35 objectives.

### Profiles · 12

- Named playthroughs, local backups, manual restore, and a pause before large automatic rollbacks. GPS navigation is invalidated on rollback.
- Profiles keep personal pins, comments, lists, favorites and progress separate. Photos, entrance waypoints and coordinate corrections remain shared.

### Updates · 14

- Version checks for the app, independent translation and photo packs, preview and rollback. Marker packs retain their existing update channel.
- Export a local issue report and optionally attach a GPS reading or JPEG. A maintainer can validate a report and prepare a marker draft.

### Windows delivery · 15

- New icon, first-run language and GPS setup, script verification and backup before tracker repair, WebView2 prerequisite check and rollback instructions.
- English and Russian guides plus screenshots captured with a clean demonstration profile.

### Verification still needed

Live pickup and save transitions, second-monitor behavior in game, clean Windows installation and signing. The public release is managed separately by the owner.
