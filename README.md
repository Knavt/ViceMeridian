<div align="center">
  <img src="src/desktop/icons/meridian.svg" width="84" alt="ViceMeridian">
  <h1>ViceMeridian</h1>
  <p><strong>Offline GTA VI map and progress tracker for Windows.</strong><br>
  Find collectibles in Leonida, plan a route and keep a checklist for each save.</p>
  <p><a href="https://github.com/Knavt/ViceMeridian/releases/latest"><strong>Download for Windows x64</strong></a> · <a href="#first-run">First run</a> · <a href="#controls">Controls</a> · <a href="docs/start-ru.md"><strong>Инструкция на русском</strong></a></p>
  <p>English &nbsp; / &nbsp; Русский &nbsp; / &nbsp; 简体中文 &nbsp; / &nbsp; Español</p>
  <p>💗 <strong>Support me · Поддержите меня · 支持我 · Apóyame</strong><br>
  <a href="https://app.lava.top/vicemeridian">Lava.top ↗</a> &nbsp; · &nbsp; <a href="https://hipolink.net/vicemeridian">Hipolink ↗</a></p>
</div>

[![A nine-stop trading card route through Vice City. The next leg is highlighted in mint and the full itinerary is on the right.](docs/gallery/route.jpg)](docs/gallery/route.jpg)

[Browse all 57 images](docs/gallery/README.md) · Demo profiles, simulated GPS and an [icon preview](docs/gallery/icons.png).

| 12,159 map locations | 11,100 progress goals | 480 card editions | 67 standard categories |
| --- | --- | --- | --- |
| Search names, addresses and safe codes | Track each playthrough separately | Collect all 18 sets | Save combinations of layers and filters |

## Routes and filters

Expand a category with the arrow. Select one or more filters and turn on **Hide found**. The app remembers your selection.

Search above the list to narrow it as you type. Clear the search to return to the last highlighted row. Under **Story and missions**, choose one of five main chapters or one of 25 side stories and mission series.

**Settings → General** can show 153 unverified locations on the map. These include 150 old jump references, two unconfirmed pickups in the woods and an extra loot box report by a basketball court. They stay out of game GPS, in-game icons and progress. Saved marks remain in your profile.

Already finished a mission? Open its map card to check which stops you can skip. Completing a mission in the journal leaves pickups on your checklist until you collect them.

Looking for [Brianna Blue’s pink card](docs/gallery/brianna.png)? Check the floor to the right of the chair. At the waterwheel, follow the link from the table to the [block on the brick pillar](docs/gallery/pillar.png).

Add stops to **My route** to plan a trip on the road network. With VISE connected and automatic GPS enabled, marking a stop as found sends the next destination to the game.

## Map views

| **3D terrain** | **Night mode** |
| --- | --- |
| [![Downtown buildings, bridges and collectibles along the river](docs/gallery/city.jpg)](docs/gallery/city.jpg) | [![Vice City streets and selected layers at night](docs/gallery/night.jpg)](docs/gallery/night.jpg) |
| Tilt the map to check the approach. If the entrance is around the corner, save it as a separate GPS destination. | Click the clock to switch between automatic, day and night lighting. |

### In-game panel and phone

Press **Alt + M** with game controls enabled to open a compact panel over a windowed or borderless game. Search across categories, switch to the full map and select a destination. **Esc** returns the app to its previous position. On a second monitor, the regular window can follow your GPS instead.

[![The Alt + M panel with results for Vice City, grouped map pins and independent zoom controls](docs/gallery/overlay.jpg)](docs/gallery/overlay.jpg)

For phone access, open **Settings → Wi-Fi**, start sharing and scan the QR code. Keep the app running on the PC. Use a trusted network because the connection uses local HTTP. Stopping the session resets pairing.

[Phone map](docs/gallery/phone-map.jpg) · [Wi-Fi sync](docs/gallery/phone-sync.jpg) · [ViceNav in your browser](https://vicenav.ru/)

## Collections and progress

| **Collection album** | **Gang operations and valuables** |
| --- | --- |
| [![A vehicle variant with a photo, ratings, map shortcut and GPS button](docs/gallery/vehicle.jpg)](docs/gallery/vehicle.jpg) | [![The journal tracks operations and their individual rewards separately](docs/gallery/gang-loot.jpg)](docs/gallery/gang-loot.jpg) |
| Browse 280 vehicle variants, 140 weapon entries, 244 animals and 55 trophies. Filter by what’s missing, then jump to the map where a location is known. | Review 39 operations and 96 individual valuables. Completing an operation leaves any unconfirmed loot on your list. |

**Map locations** shows the [catalog breakdown](docs/marker-updates.md). Progress excludes 946 reference locations. Cards can appear at 593 locations, but each edition counts once. The **100%** checklist tracks game objectives separately.

VISE scripts can update supported pickups, deliveries and counters as you play. Driving past a pin doesn’t collect it. Manual corrections survive a repeated sync. **Settings → Saves** previews JSAV v3 and supported JSON files. Protected ASAV saves require live tracking.

**In 2.2.18** we [reviewed 46 disputed markers](docs/marker-review-2.2.18.tsv) and corrected positions or heights for 37. New links take you from stores to safes, from landmarks to scans and from the parking garage mural to its photo spot.

**In 2.2.17** the map corrects 17 reading locations and distinguishes titles on nearby shelves. VISE imports now include confirmed cards. The chapter filter covers all 99 main missions, and search includes secondary categories and door codes.

**In 2.2.16** open markers reflect tracker and phone updates while you type. The map also handles rapid GPS changes, protects personal pins during sync and fixes score detection at three basketball hoops.

The tracker can recover missed collectibles through VISE when Windows blocks access to game memory. Update the scripts in **Settings → Game**. After two matching scans, the map adds confirmed finds without changing manual marks or exclusions.

The map follows the running game across compatible launchers, including Tequila Classic and Native. The game and the map can start in either order. Open **Settings → Game** to check the detected process and VISE folder. Automatic detection keeps your saved folder preference.

**In 2.2.13** all seven book swaps use their own save keys. The tracker can correct earlier automatic marks from stored game codes while keeping your manual marks and exclusions. We moved 32 markers and merged 50 duplicates in [the latest map review](docs/coordinates-20.tsv). The VISE script shows safe codes as you approach.

**In 2.2.12** the Burg safe holds meteorite 092. Look for 326 and 327 by the same rock on the seabed and tick 327 manually. Its save key is ambiguous. The map now separates the floor box and wall phone box in the blue building by the basketball court. [Map changes](docs/marker-updates.md)

**Version 2.2.11** fixes 109 of the 112 Ahol scan assignments. When you open a playthrough, ViceMeridian moves an automatic mark only if its saved game key identifies the correct object. Manual marks, exclusions and entries without a key stay where they are.

[Tracking coverage](docs/progress.md) · [Save formats](docs/save-import.md) · [Album sources](docs/album.md)

## First run

1. [Open the latest release](https://github.com/Knavt/ViceMeridian/releases/latest). Run **Setup** or extract the **Portable ZIP** completely and open `ViceMeridian.exe`. Both packages include the offline map. Windows x64 and [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) are required. The binaries are unsigned.
2. Choose a language and a profile. Search, route planning, notes and manual progress work with the game closed. Select a separate profile for each save.
3. For live GPS and statistics, start the game with VISE and open **Settings → Game**. Check the folder and install or update the scripts there. If detection fails, choose the game executable or the VISE folder manually. For the panel, enable **VISE connection** and **Controls**. In-game markers are optional.
4. To sync with [ViceNav](https://vicenav.ru/), sign in under **Settings → Account** and link the current playthrough to a web profile.

After updating the app, update the VISE scripts from **Settings → Game**. Enable in-game markers to see **Pin colours**. Choose **Match ViceMeridian** for the framed eye on WAiNK scans and the same flag for all mini-golf locations. If VISE cannot draw a custom icon, the game uses a built-in one. **GTA palette** uses the game’s own icons and colours.

> **Upgrading?** Close the app and copy your profile folder first. Portable uses `profile` beside the EXE. Setup uses `%APPDATA%\ViceMeridian`. The standalone EXE is for installations that already have the `data` folder. For a fresh install choose Setup or Portable. The GitHub source archives omit map assets.

## Controls

| Action | Shortcut |
| --- | --- |
| Mark a pin found or undo it | Right-click the pin. Turn off **Hide found** to see completed pins. |
| Mark the remaining items in a category | Right-click its name and confirm. This includes hidden items and creates a backup. |
| Rotate the map | Hold the right mouse button and drag |
| Switch to the overhead map / center on the player | **Space** / **C** |
| Place a personal pin / set a waypoint | **M**, then click / **F**, then click |
| Clear the GPS waypoint / open route planner | **Shift + F** / **R** |
| Open the map panel with the game focused / search it / close it | **Alt + M** / **Ctrl + F** / **Esc** |
| Send the selected stop to GPS / toggle its status in the panel | **F7** / **F8** |
| Show or hide the desktop window | **Ctrl + Shift + M** |
| VISE quick menu in game / GPS / mark found / close | **Alt + N** / **Enter** / **F8** / **Backspace** |

These are the defaults. Check **Settings → Game → Game map** to view or change panel shortcuts. The pink book beside **More** opens **Album**.

[Route planning](docs/routes.md) · [Build and test](src/desktop/README.md) · [Changes](CHANGELOG.md) · [Credits and licensing](docs/NOTICE.md)

ViceMeridian is an independent fan project.
