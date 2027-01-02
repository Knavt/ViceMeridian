<div align="center">
  <img src="src/desktop/icons/wordmark.svg" width="320" alt="ViceMeridian">
  <h1>ViceMeridian 3.0.0</h1>
  <p><strong>An offline map of Leonida for GTA VI on Windows.</strong><br>
  Pick a card set, hide the ones you own and plot a drive through Vice City.<br>
  Keep a separate map and journal for each save.</p>
  <p><a href="https://github.com/Knavt/ViceMeridian/releases/latest"><strong>Download for Windows x64</strong></a> · <a href="#first-run">First run</a> · <a href="#controls">Controls</a> · <a href="docs/start-ru.md"><strong>Инструкция на русском</strong></a></p>
  <p>English &nbsp; / &nbsp; Русский &nbsp; / &nbsp; 简体中文 &nbsp; / &nbsp; Español</p>
</div>

[![A 10.7 km drive through Vice City to collect nine trading cards](docs/gallery/route.jpg)](docs/gallery/route.jpg)

[View the gallery](docs/gallery/README.md) · [What’s new in 3.0.0](CHANGELOG.md) · [Open ViceNav in your browser](https://vicenav.ru/)

## A new window on Leonida

The district tabs, route planner and Windows controls share a single title bar. A pink highlight keeps your current district in view. Drag the bar to move the map to a second monitor, or double-click it to fill the screen.

The Rust route planner keeps the roads in memory between trips. Our [596-stop benchmark](CHANGELOG.md) dropped from **458.5 ms to 46.3 ms** with the same stops and roads.

| 12,159 map locations | 11,100 progress goals | 480 card editions | 67 standard categories |
| --- | --- | --- | --- |
| Search names, addresses and safe codes | Track each playthrough separately | Collect all 18 sets | Save combinations of layers and filters |

## Trading cards and map icons

The album follows GTA VI’s **18 card sets**. Each edition uses its in-game ID, so a card with several pickup spots fills one slot. Select a missing card to check the photo and jump to the map.

| **Trading card album** | **57 native GTA VI icons** |
| --- | --- |
| [![Trading cards grouped by set with pickup photos](docs/gallery/album1.jpg)](docs/gallery/album1.jpg) | [![Trading cards and landmarks on the Vice City night map](docs/gallery/night.jpg)](docs/gallery/night.jpg) |
| Filter the album by set or show just the cards you still need. | Recognize the same gold card on the map. With VISE, pick the original game colours or match ViceMeridian. |

## Routes and filters

Expand a category with the arrow. Select one or more filters and turn on **Hide found**. The app remembers your selection.

Search above the list to narrow it as you type. Clear the search to return to the last highlighted row. Under **Story and missions**, choose one of five main chapters or one of 25 side stories and mission series.

**Settings → General** can show 153 unverified locations on the map. These include 150 old jump references, two unconfirmed pickups in the woods and an extra loot box report by a basketball court. They stay out of game GPS, in-game icons and progress. Saved marks remain in your profile.

Already finished a mission? Open its map card to check which stops you can skip. Completing a mission in the journal leaves pickups on your checklist until you collect them.

Looking for [Brianna Blue’s pink card](docs/gallery/brianna.png)? Check the floor to the right of the chair. At the waterwheel, follow the link from the table to the [block on the brick pillar](docs/gallery/pillar.png).

Add stops to **My route** to plan a trip on the road network. With VISE connected and automatic GPS enabled, marking a stop as found sends the next destination to the game.

## Map views

| **3D terrain** | **Map layers** |
| --- | --- |
| [![Downtown buildings, bridges and collectibles along the river](docs/gallery/city.jpg)](docs/gallery/city.jpg) | [![Vice City streets with the map filters open](docs/gallery/map.jpg)](docs/gallery/map.jpg) |
| Tilt the map to check the approach. If the entrance is around the corner, save it as a separate GPS destination. | Switch layers as you go. Click the clock to cycle through automatic, day and night lighting. |

### In-game panel and phone

Press **Alt + M** with game controls enabled to open a compact panel over a windowed or borderless game. Search across categories, switch to the full map and select a destination. **Esc** returns the app to its previous position. On a second monitor, the regular window can follow your GPS instead.

[![The Alt + M panel with results for Vice City, grouped map pins and independent zoom controls](docs/gallery/overlay.jpg)](docs/gallery/overlay.jpg)

For phone access, open **Settings → Wi-Fi**, start sharing and scan the QR code. Keep the app running on the PC. Use a trusted network because the connection uses local HTTP. Stopping the session resets pairing.

You can also use [ViceNav](https://vicenav.ru/) · [Mirror](https://vicenav.online/). Sign in to keep your finds in sync across the desktop and mobile maps.

[![ViceNav in a browser, with the Vice City street map at night](docs/gallery/01-city.png)](docs/gallery/01-city.png)

## Collections and progress

| **Collection album** | **Gang operations and valuables** |
| --- | --- |
| [![A vehicle variant with a photo, ratings, map shortcut and GPS button](docs/gallery/vehicle.jpg)](docs/gallery/vehicle.jpg) | [![The journal tracks operations and their individual rewards separately](docs/gallery/gang-loot.jpg)](docs/gallery/gang-loot.jpg) |
| Browse 280 vehicle variants, 140 weapon entries, 244 animals and 55 trophies. Filter by what’s missing, then jump to the map where a location is known. | Review 39 operations and 96 individual valuables. Completing an operation leaves any unconfirmed loot on your list. |

**Map locations** shows the [catalog breakdown](docs/marker-updates.md). Progress excludes 946 reference locations. Cards can appear at 593 locations, but each edition counts once. The **100%** checklist tracks game objectives separately.

VISE scripts can update supported pickups, deliveries and counters as you play. Driving past a pin doesn’t collect it. Manual corrections survive a repeated sync. **Settings → Saves** previews JSAV v3 and supported JSON files. Protected ASAV saves require live tracking.

The tracker can recover missed collectibles through VISE when Windows blocks access to game memory. Update the scripts in **Settings → Game**. After two matching scans, the map adds confirmed finds without changing manual marks or exclusions.

The map follows the running game across compatible launchers, including Tequila Classic and Native. The game and the map can start in either order. Open **Settings → Game** to check the detected process and VISE folder. Automatic detection keeps your saved folder preference.

[Tracking coverage](docs/progress.md) · [Save formats](docs/save-import.md) · [Album sources](docs/album.md)

## First run

1. [Open the latest release](https://github.com/Knavt/ViceMeridian/releases/latest). Run **Setup** or extract the **Portable ZIP** completely and open `ViceMeridian.exe`. Both packages include the offline map. Windows x64 and [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) are required. The binaries are unsigned.
2. Choose a language and a profile. Search, route planning, notes and manual progress work with the game closed. Select a separate profile for each save.
3. For live GPS and statistics, start the game with VISE and open **Settings → Game**. Check the folder and install or update the scripts there. If detection fails, choose the game executable or the VISE folder manually. For the panel, enable **VISE connection** and **Controls**. In-game markers are optional.
4. To sync with [ViceNav](https://vicenav.ru/), sign in under **Settings → Account** and link the current playthrough to a web profile.

To update, open **Settings → General → Check updates**. If a newer release is available, click **Update and restart**. ViceMeridian verifies the new executable, saves progress and keeps the previous executable in the app folder. The offline map stays in place.

If you have the original 3.0.0 with the Windows title bar, install the [refreshed 3.0.0](https://github.com/Knavt/ViceMeridian/releases/tag/v3.0.0) once. Both builds use the same version number.

[![General settings with Check updates](docs/gallery/panel-general.jpg)](docs/gallery/panel-general.jpg)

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

[Route planning](docs/routes.md) · [Build and test](src/desktop/README.md) · [Changes](CHANGELOG.md) · [Sources and licenses](src/desktop/COLLECTIONS.md#sources)

ViceMeridian is an independent fan project by [Knavt](https://github.com/Knavt).

**Support me · Поддержите меня · 支持我 · Apóyame** · [Lava.top](https://app.lava.top/vicemeridian) · [Hipolink](https://hipolink.net/vicemeridian)
