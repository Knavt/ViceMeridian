<div align="center">
  <img src="src/desktop/icons/meridian.svg" width="84" alt="ViceMeridian">
  <h1>ViceMeridian</h1>
  <p><strong>An offline GTA VI map and collection tracker for Windows.</strong><br>
  Plan a route through Leonida, send the next stop to GPS and see exactly what’s left in each playthrough.</p>
  <p><a href="https://github.com/Knavt/ViceMeridian/releases/latest"><strong>Download for Windows x64</strong></a> · <a href="#first-run">First run</a> · <a href="#controls">Controls</a> · <a href="docs/start-ru.md"><strong>Инструкция на русском</strong></a></p>
  <p>English &nbsp; / &nbsp; Русский &nbsp; / &nbsp; 简体中文 &nbsp; / &nbsp; Español</p>
  <p>💗 <strong>Support me · Поддержите меня · 支持我 · Apóyame</strong><br>
  <a href="https://app.lava.top/vicemeridian">Lava.top ↗</a> &nbsp; · &nbsp; <a href="https://hipolink.net/vicemeridian">Hipolink ↗</a></p>
</div>

[![A nine-stop trading card route through Vice City. The next leg is highlighted in mint and the full itinerary is on the right.](docs/screens/route-22.jpg)](docs/screens/route-22.jpg)

**Nine cards, one trip.** Choose a district and hide the cards you already own. Add the others to **My route** and let ViceMeridian order the stops along the road network. With live GPS connected, checking off your current stop can send the next one straight to the game. You can also plan the entire trip offline.

| 12,220 map locations | 11,164 progress goals | 480 card editions | 68 map categories |
| --- | --- | --- | --- |
| Search names, addresses and safe codes | Track each playthrough separately | Collect all 18 sets | Save combinations of layers and filters |

## Choose what to show

Expand a category with its arrow, then select several filters. Click a selected filter again to remove it. ViceMeridian restores your selection when you reopen the app. The counts line up across categories and their nested options.

Choose several gangs to compare their hideouts among 43 locations. Under **ATMs**, choose from 340 standard pins and 133 green pins. The green pins include 12 groups with a towable machine. Where two pins overlap, the green ATM symbol appears on top.

## Explore street by street

| **See the approach in 3D** | **Plan a night run** |
| --- | --- |
| [![Downtown buildings, bridges and collectibles along the river](docs/screens/city-22.jpg)](docs/screens/city-22.jpg) | [![Vice City streets and selected layers at night](docs/screens/night-22.jpg)](docs/screens/night-22.jpg) |
| Tilt the camera to spot a roof, bridge or underpass. Save a separate entrance pin when the door is around the corner. | Switch between a street plan and 3D terrain. Pick nearby pins individually, check a reference photo or save your own clue. |

### Keep the map within reach

Press **Alt + M** with game controls enabled to open a compact panel over a windowed or borderless game. Search across categories, switch to the full map and select a destination. **Esc** returns the app to its previous position. On a second monitor, the regular window can follow your GPS instead.

[![The Alt + M panel with results for Vice City, grouped map pins and independent zoom controls](docs/screens/atlas-22.jpg)](docs/screens/atlas-22.jpg)

Want the map on your phone? Open **Settings → Wi-Fi**, start sharing and scan the QR code. Keep ViceMeridian running on the PC. The phone connects over local HTTP, so use a trusted network. Stopping the session resets pairing.

## Find the missing piece

| **Collection album** | **Gang operations and valuables** |
| --- | --- |
| [![A vehicle variant with a photo, ratings, map shortcut and GPS button](docs/screens/album-22.jpg)](docs/screens/album-22.jpg) | [![The journal tracks operations and their individual rewards separately](docs/screens/tasks-22.jpg)](docs/screens/tasks-22.jpg) |
| Browse 280 vehicle variants, 140 weapon entries, 244 animals and 55 trophies. Filter by what’s missing, then jump to the map where a location is known. | Review 39 operations and 96 individual valuables. Completing an operation leaves any unconfirmed loot on your list. |

**What counts?** Open **Map locations** above the progress bar for a breakdown. In the [default catalog](docs/marker-updates.md), 943 reference locations are for navigation. The 593 card locations represent 480 collectible editions. Finding the same edition at another address counts once. The separate **100%** checklist tracks game objectives.

**What updates automatically?** With compatible VISE scripts, supported pickups, deliveries and game counters update as you play. Driving past a pin doesn’t collect it. Manual corrections survive a repeated sync. You can also preview a supported local save before importing it. Protected ASAV files require live tracking. [Tracking coverage](docs/progress.md) · [Save formats](docs/save-import.md) · [Album sources](docs/album.md)

## First run

1. [Open the latest release](https://github.com/Knavt/ViceMeridian/releases/latest). Run **Setup** or extract the **Portable ZIP** completely and open `ViceMeridian.exe`. Both packages include the offline map. Windows x64 and [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) are required. The binaries are unsigned.
2. Choose a language and a profile. Search, route planning, notes and manual progress work with the game closed. Select a separate profile for each save.
3. For live GPS and statistics, open **Settings → Game**, select your VISE folder and install or update the scripts. You can leave in-game markers switched off. Use the preview to try the overlay first.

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

ViceMeridian is an independent fan project. Screenshots show the Windows interface with a demonstration profile. Select any image to view it at full size.
