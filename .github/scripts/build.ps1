$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = (Resolve-Path "$PSScriptRoot/../..").Path
Set-Location $root
$version = (Get-Content updates/app.json -Raw | ConvertFrom-Json).release
$stage = "$root/.build/stage"
$out = "$root/.build/releases/v$version"
$env:VM_RAW = "$root/.build/offline/data"
$env:VM_PACKED = "$stage/payload/data"
New-Item -ItemType Directory -Path $out | Out-Null

# This public archive is the common, uncompressed source for the 191 map meshes.
$zip = "$root/.build/map.zip"
curl.exe --fail --location --retry 3 --output $zip 'https://github.com/Knavt/ViceMeridian/releases/download/v2.0.0/ViceMeridian-2.0.0-Portable.zip'
if ((Get-FileHash $zip).Hash -ne '9B3C6C36DDDD16B98873372F38F9675BD77ACD63456D77BDDA56DAF2E653493E') {
    throw 'The map archive failed SHA-256 verification'
}
7z x $zip 'data/*' '-x!data/atlas/*' '-o.build/offline' -y | Out-Null

node .github/scripts/test-release.cjs
node .github/scripts/catalog.mjs check
Set-Location src/desktop
node prepare.cjs $env:VM_RAW
node test-waypoint-heights.cjs
foreach ($test in Get-ChildItem 'test-*.mjs') {
    if ($test.Name -eq 'test-heights.mjs') { node $test.Name $env:VM_RAW }
    else { node $test.Name }
}
foreach ($test in Get-ChildItem -File -Name) {
    # The UI and VISE integration suites use local Chromium and Lua fixtures.
    if ($test -match '^(beta-.*-test\.(mjs|cjs)|marker-report-test\.cjs)$' -and
        $test -notin 'beta-map-ui-test.cjs', 'beta-tools-vise-test.cjs') {
        node $test
    }
}
cargo build --release --locked
node package.cjs $env:VM_RAW $stage
cargo test --release --locked
node test-heights.mjs $env:VM_PACKED

Set-Location $stage
$nsis = "${env:ProgramFiles(x86)}\NSIS\makensis.exe"
if (!(Test-Path $nsis)) { choco install nsis -y --no-progress }
& $nsis /V2 setup.nsi
Move-Item "ViceMeridian-$version-Setup.exe" $out
Rename-Item payload/vm-installed.flag portable.flag
Copy-Item payload/ViceMeridian.exe $out
New-Item payload/profile -ItemType Directory | Out-Null
$portable = "$out/ViceMeridian-$version-Portable.zip"
[IO.Compression.ZipFile]::CreateFromDirectory("$stage/payload", $portable)
7z t $portable | Out-Null
Copy-Item "$root/updates/app.json" $out
Set-Location $out
Get-FileHash ViceMeridian-*, ViceMeridian.exe, app.json | ForEach-Object {
    "$($_.Hash)  $(Split-Path $_.Path -Leaf)"
} | Set-Content -Encoding ascii SHA256SUMS.txt
Get-Content SHA256SUMS.txt
