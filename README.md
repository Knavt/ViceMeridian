<div align="center">
  <img src="src/desktop/icons/meridian.svg" width="92" alt="ViceMeridian palm">
  <h1>ViceMeridian</h1>
  <p><strong>A second screen for exploring Leonida in GTA VI.</strong><br>
  Plan a run, follow your position and see what you still need to collect.</p>
  <p>Windows x64 &nbsp;·&nbsp; Setup &amp; Portable &nbsp;·&nbsp; English / Русский / 简体中文 / Español</p>
  <p><a href="https://github.com/Knavt/ViceMeridian/releases/latest"><strong>Download the latest release</strong></a> &nbsp; / &nbsp; <a href="#get-started">Get started</a> &nbsp; / &nbsp; <a href="#map-tools">Map tools</a> &nbsp; / &nbsp; <a href="#gallery">Gallery</a> &nbsp; / &nbsp; <a href="docs/start-ru.md">На русском</a></p>
</div>

![A nine-stop trading card route through Vice City, with the itinerary on the right](docs/screens/route.png)

**Pick the stops. Let the map keep track.** Turn on the categories you want or add individual places to a list. ViceMeridian orders the stops, draws the route and keeps the next destination on the right. With a compatible live tracker, a confirmed pickup can advance the in-game waypoint after the collected pin disappears from the map.

| 12,234 locations | 70 categories | 2 map views | 4 languages |
| --- | --- | --- | --- |
| Included in catalog v2.5 | From trading cards to stunt jumps | Offline vector 2D and 3D terrain, day and night | English, Russian, Simplified Chinese and Spanish |

The [review of 7,809 locations](docs/marker-review-2.1.20.tsv) separates confirmed matches from approximate and unconfirmed sites. The [catalog review](docs/marker-updates.md) combined [1,071 pairs of duplicate markers](docs/marker-merges.tsv) and [454 other locations](docs/reviewed-sites.tsv). Both IDs still work. A personal position edit, note or photo can keep two markers separate, so your map may show more locations.

## Get started

[Download Setup, Portable and SHA-256 checksums](https://github.com/Knavt/ViceMeridian/releases/latest)

1. **Install** with the file ending in `-Setup.exe` or extract the entire Portable ZIP to a writable folder and run `ViceMeridian.exe`. For an existing installation with the offline data folder, you can also replace just **ViceMeridian.exe**. The app uses [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/).
2. **Choose a language** and open the map. Browse offline, search for places, add personal pins and build a route without launching the game.
3. **Connect GPS if you want live tracking.** Open **Settings → General → Game connection**, select the VISE folder and check GPS, statistics and Luau watch. Install or repair the two scripts when prompted. Existing files are backed up in `ViceMeridian-backups` inside the selected folder.
4. **Choose a profile** for your playthrough. Click **My progress → Profiles** before changing saves. The tracker pauses when a large loss of confirmed items suggests a rollback.

> **Windows x64** · Choose one of the two packages above. Both include the offline map. The binaries are unsigned. The source archives omit the large map assets.

## Phone map over Wi-Fi

Connect both devices to a trusted LAN. In the Windows app choose **Settings → Wi-Fi sync → Start** and scan the QR code, or use the displayed HTTP address and PIN. Keep the app open. Pairing resets when the server stops. The connection uses local HTTP without encryption. The phone reads live GPS and progress. Choose **Sync with PC** on the phone to send new finds, notes and pins. Remove finds on the PC.

Use `ViceMeridian.exe --wifi` to start sharing for a single session and open the pairing screen. Automatic startup remains optional.

## Map tools

Right-click a marker to mark it found. Right-clicking again keeps the check. Use its card or History to undo. Hold the right button and drag to rotate.

| When you want to… | Try this |
| --- | --- |
| Finish a district | Open **More**. Combine a county, district, chapter, tracking method or favorite status with your current categories. Save the view for later. |
| Find an entrance | [Click overlapping pins](docs/screens/nearby.png) and use the icons or arrows in the card. Read the height difference near your GPS position. An **≈** marks an estimate from the map. Save the door separately from the collectible. |
| Visit a personal list | Add locations from their cards, then choose **Route → My route**. Include custom pins if needed. Dashed sections show gaps in the road network. |
| Track a collection | Hide found items and keep collecting. Supported items can update in hidden categories without a notification. The progress panel groups items by tracking method. |
| Remember a clue | Read a safe code, open a reference photo full screen, attach your own screenshot or leave a note. |
| Check a save | Review automatic and manual marks by county or category. Undo a recent change or restore a local backup. |
| Plan for 100% | Track 35 objectives based on the [PowerPyx completion guide](https://www.powerpyx.com/gta-6-100-completion-checklist-guide/). VISE can update up to 26 from game statistics. You can edit every value. A single card and a complete set count differently. |

### How live navigation works

The itinerary stays in ViceMeridian. Only **one waypoint at a time** can go to the game. With **Next GPS pin after pickup** enabled, the next pin requires fresh GPS, a confirmed pickup of the current target, a saved progress change and removal of the pin from the rendered map. Driving past a target, marking it manually or skipping it does not send the next pin.

When the app shows **GPS paused**, route planning can use the last known position from the current game session. Automatic waypoint changes wait for fresh GPS.

VISE can report looted SCOOP containers and yellow crates near the player, as well as 19 vehicle deliveries. After updating the app, update the scripts under **Game connection**. Check **100% → Read goals from GTA via VISE** to enable live checklist updates. [What counts as found](docs/progress.md)

Automatic tracking depends on available game events and statistics. Some items require manual confirmation. Profile selection is manual. [Route details](docs/routes.md) · [Tracking coverage](src/desktop/COLLECTIONS.md)

## Gallery

| Find trading cards | Inspect a safe |
| --- | --- |
| [![Trading cards in the city](docs/screens/cards.png)](docs/screens/cards.png) | [![Compact safe card with keypad code](docs/screens/location.png)](docs/screens/location.png) |
| **Save a set of filters** | **Review progress** |
| [![Advanced filters and saved views](docs/screens/filters.png)](docs/screens/filters.png) | [![Category totals and counts by tracking method](docs/screens/progress.png)](docs/screens/progress.png) |

Screens captured in the Windows app with an isolated demo profile. Select an image to open it at full size.

## Controls

| Key | Action |
| --- | --- |
| **C** | Center on the player |
| **Space** | Switch to the overhead view |
| **M** | Add a personal marker |
| **F** | Set a waypoint |
| **L** | Show or hide the filter drawer |

## Accounts and saved progress

Open **Settings → Account** to sign in to [ViceNav](https://vicenav.ru/) or register. Link a playthrough to sync finds, favorites, personal pins, notes, route stops and checklist values. Each local playthrough has its own link. Offline use remains available. [Account guide](docs/accounts.md)

Open **Save import → Local saves** to review a detected story slot, a plain JSAV v3 file or a supported JSON export. For a custom launcher path, use **Add folder**. Choose **Add to this playthrough** for a one-time import. **Sync changes automatically** applies the preview and watches that source for updates. Both options create a backup before adding progress. These features run locally without a separate tracker.

For protected ASAV slots, load the save in the game and use live tracking. ViceMeridian only identifies the ASAV format. To check past SCOOP searches, review the VISE log or a supported open export. Only recorded searches can be recovered this way. The last VISE snapshot and log have no slot ID, so verify the active playthrough before importing. LootGoblin Tracker Full remains an optional source under **Other sources**. [Formats and limitations](docs/save-import.md)

## Keep your data

Portable stores your data in `profile` next to the executable. Setup uses `%APPDATA%\ViceMeridian`. Close the app before copying the entire profile folder. Back up the destination first. The most recent 16 progress snapshots are kept locally. Photos and installed data packs live outside those snapshots.

The app checks the [shared map database](docs/catalog-sync.md) on startup. Compatible updates load on the next launch or immediately via **Settings → Updates → Check → Apply**. An offline copy is always available. Translations and reference photos have separate previews and rollbacks. Private GitHub checks require an authorized GitHub CLI. You can also import local JSON files. **Report** on a location card exports a proposal for review. It does not upload your profile.

[Localization audit](docs/localization.md) · [Update formats](docs/components.md) · [Marker review](docs/marker-updates.md) · [Catalog sync](docs/catalog-sync.md) · [Build guide and testing](ROADMAP-2.0.md) · [Changes](CHANGELOG.md)

<details>
<summary><strong>Build the Windows app</strong></summary>

Use Rust MSVC, Visual Studio C++ Build Tools, Node.js, WebView2 and NSIS. The external data directory must include the map meshes, vendor files, icons and reference images. It is not stored in Git.

```powershell
Set-Location src/desktop
node prepare.cjs $env:DATA
node test-app-update.mjs
node test-sync.mjs
node test-revision.mjs
node test-heights.mjs $env:DATA
cargo test --release --locked
cargo build --release --locked
node package.cjs $env:DATA ../../.build/package
makensis ../../.build/package/setup.nsi
```

Use a new packaging directory for every build. To create Portable, copy the contents of `payload` to a clean staging directory, replace `vm-installed.flag` with an empty `portable.flag`, add an empty `profile` folder and zip the contents. Keep any `WebView2Loader.dll` supplied by Tauri alongside the executable in both packages.

Every push to `main` starts the [Windows release workflow](.github/workflows/release.yml). It builds the pushed commit, tests both the code and the packed map, then verifies the uploaded files before publishing. The workflow uses the original 2.0.0 Portable archive as its checksum-pinned map source.

The workflow run number supplies the patch version, starting at 2.1.1. Re-running an existing build preserves its version. The release's `app.json` is the live update feed. The checked-in version is the local build baseline and lets older clients discover the switch to automatic updates. To reproduce a release locally, run `node .github/scripts/release.cjs prepare` with `GITHUB_RUN_NUMBER` and `GITHUB_SHA` set to the matching workflow number and commit in a clean checkout before the build steps above. The script edits the build files locally.

</details>

ViceMeridian is an independent fan project. Third-party terms and credits are included in `NOTICE.txt` with the Windows build. See [data notices](docs/NOTICE.md) for source and license information.
