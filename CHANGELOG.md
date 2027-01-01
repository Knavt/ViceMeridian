# ViceMeridian

## 2.2.13 · Windows x64

- Исправили все семь привязок книгообмена. Если в профиле сохранился код игры, трекер может исправить старую автоматическую отметку. Ручные отметки и отмены сохраняются.
- В [базе 20](docs/coordinates-20.tsv) объединили 50 дублей с сохранением старых ID и перенесли 32 точки. Ещё у 54 мест после сверки сохранили координаты. На карте 12 159 мест и 11 100 целей.
- Уточнили расположение журналов, часов и ящиков. [Предыдущая сверка](docs/coordinates-19.md) описывает изменения до ревизии 19 включительно.
- Добавили подсказки с кодами сейфов рядом с игроком. Для работы нужен [скрипт VISE](mod/README.md).

## 2.2.12 · Windows x64

- У подводной станции Burg сейф связан с метеоритом № 092. Фрагменты № 326 и № 327 отмечены у камня на дне. № 327 отмечается вручную из-за повторяющегося кода. Ручные находки и исключения сохранены.
- Уточнены высоты 22 реликвий, 14 мест сбора гонщиков и семи ящиков. Исправлены позиции гаража Нэнси, затонувшей машины и настила лагеря Freedom Raft. Обновлены подсказки к посадочным зонам, баннеру, резьбе на дереве и заданиям Ясмани.
- В здании у баскетбольной площадки отмечены два предмета. Старая третья метка доступна в неподтверждённых местах. В обычном списке 1 142 жёлтых ящика. На карте 12 215 мест, 946 справочных точек и 11 156 целей.

## 2.2.11 · Windows x64

- В базе 12 исправлены привязки 109 из 112 сканов Ahol. При открытии прохождения переносятся только автоматические отметки с сохранённым игровым кодом. Ручные отметки, исключения и записи без кода остаются на месте.
- В режиме «Как в ViceMeridian» у сканов WAiNK появился глаз в рамке. Площадка и три задания мини-гольфа обозначены одним флажком. «Палитра GTA» возвращает штатные значки и цвета игры. После обновления установите скрипты заново через «Настройки → Игра».
- У водяного колеса связаны «Стол Марио» и «Блок Марио». Уточнены положение розовой карточки Брианны Блю, оба поручения Ширли и место старта поездки на скутере.
- Исправлены подсказки на четырёх языках, в том числе о журналах на вышках. Скрыты 58 фотографий с неверными или бесполезными ориентирами.

## 2.2.10 · Windows x64

- Поиск теперь над списком. По мере ввода список сокращается, после очистки последняя выбранная строка остаётся на экране с подсветкой.
- На карте основной сюжет разбит на пять глав. Побочные задания собраны в 25 историй и серий. В журнале также можно выбрать отдельную историю.
- В настройках можно включить 150 старых ориентиров для прыжков и два неподтверждённых места в лесу. Они скрыты по умолчанию, исключены из прогресса, GPS и значков в GTA. Сохранённые отметки и заметки остаются в профиле.
- В базе 11 осталось 12 215 мест. В новом интерфейсе учитываются 11 157 целей.

## 2.2.9 · Windows x64

- Three mini-golf challenges and the separate Dino Golf venue now share one flag. Activity, wildlife, public service and transport icons were corrected across 368 locations.
- Game markers with the same position, height, sprite and colour share a single drawing. Each task keeps its own menu entry. Alternate locations of a trading card no longer crowd out other nearby stops.
- Mission cards explain when to skip an earlier clue, a finished mission or a missed pickup. Journal entries and map progress stay separate.
- Database 11 adds 39 GPS heights, corrects the 3D pin at Frontier Adventure Golf and merges duplicate Grotti RSX and flamingo locations. Existing links still work.
- A stale GPS reading after a pause no longer replaces a newly set destination or restores a cleared one.
- The VISE log reader resumes at the last byte read after an interruption. The bridge retries short file locks, restores the previous data if its checksum cannot be written and stops refreshing when pins, controls and alerts are all off.
- The account form has a single submit button. Closing settings during sign-in keeps the window closed.
- Enter saves a filter preset. Escape cancels a rename. Preset export also works in the paired phone browser.

## 2.2.8 · Windows x64

- Choose between [Lava.top](https://app.lava.top/vicemeridian) and [Hipolink](https://hipolink.net/vicemeridian) under Settings → General → Support me.

## 2.2.7 · Windows x64

- Added a [Support me](https://app.lava.top/vicemeridian) button to Settings → General in English, Russian, Simplified Chinese and Spanish. It opens Lava.top in your browser.

## 2.2.6 · Windows x64

- Keep panel actions aligned with the latest filtered search. Preserve cross-category code filters and skip completed card editions in the radar.
- Retry failed GPS commands and distinguish adjacent targets.
- Guard phone sync against profile changes, preserve deliberate note deletions, and retain personal marker heights and identities on import.
- Database 10 corrects six Russian titles and one card district without changing marker IDs.

## 2.2.5 · Windows x64

- Keep progress on one marker when a current pin has a note, photo, entrance or location check. Respect explicit unmarks and preserve edits on retired pins.
- Respect manual game GPS changes after a pause and mirror waypoint moves over two metres.
- Clear nested selections for the selected group with All and apply advanced filters to search results.

## 2.2.4 · Windows x64

- Notes, photos, entrances and location checks now keep updated marker coordinates across restarts. Resetting a manual position restores the current catalog location.
- Keep the local GPS beam on the map surface and send the object's height to the game. Ignore stale heights after a rollback to a different position.
- Prevent opening a nearby loot box from marking the wrong one. Include database 9 with five additional 3D pin corrections.

## 2.2.3 · Windows x64

- Enable “Set route waypoint in game” to send the destination to GPS when you plan or rebuild a route. If the game is paused, the app waits for a fresh GPS reading.
- Reduced GPU use in the map panel, kept GPS messages above the buttons and added panel shortcuts to Help.
- Fixed nearest-pin selection for code locations and collection counts across multiple card sets. Search for a gang by name to find its bases.
- Corrected 56 names, one description and 81 map pin heights. Card series no longer appear as districts.
- Marked 12 more ATM groups in green. Of the 473 ATM pins, 133 include a towable machine and 340 are standard.

## 2.2.2 · Windows x64

- Aligned filter counts and added multiple selections within a category. Selections return when you reopen the app or load a saved preset.
- Grouped 43 locations by gang. Choose multiple groups to show their locations together.
- Combined 352 standard and 121 towable ATM pins in one category. Green towable ATM symbols appear above overlapping standard ATM symbols.
- The map now has 68 filter categories. The 12,220 locations and 11,164 progress goals are unchanged.

## 2.2.1 · Windows x64

- Updated 550 map labels and corrected 76 pin locations, including the Hotel Bello bar on Capri and the Kalinga .50 in the Black Eagle warehouse safe.
- Relabeled 101 SCOOP crates, moved seven black boxes to Other boxes and added eight items to the Unique weapons filter.
- Merged 15 duplicate locations, including six safes. The map now shows 12,220 locations and 11,164 progress goals across 69 categories.

## 2.2.0 · Windows x64

- Open the pause map with Alt + M, search for a location and send a single GPS waypoint. Manual finds now advance the current route as well.
- Toggle a pin with a right-click. Right-click a category to review the number of new marks and save a backup before completing it.
- The map now distinguishes 12,231 locations from 11,174 progress goals. The 63 entries from Other appear in named categories with their existing IDs.
- Browse the collection album and track 39 gang operations separately from 96 loot items. Keep distinct playthroughs and preview local save imports.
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
