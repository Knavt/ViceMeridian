param([Parameter(Mandatory=$true)][string]$Data,[switch]$Preview)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot\..\..").Path
$src=(Resolve-Path -LiteralPath $Data).Path
Set-Location $PSScriptRoot
node prepare.cjs $src
if ($LASTEXITCODE) {throw 'Failed to prepare map UI'}
cargo build --locked -j 5
if ($LASTEXITCODE) {throw 'Failed to build desktop app'}
if ($Preview) {
    $out=Join-Path $root '.build\preview'
    New-Item "$out\profile" -Force -ItemType Directory | Out-Null
    New-Item "$out\preview.flag" -Force -ItemType File | Out-Null
    foreach($name in 'config.json','progreso.json'){
        $file=Join-Path "$env:APPDATA\MapaLeonidaGTAVI" $name
        if ((Test-Path $file) -and !(Test-Path "$out\profile\$name")) {Copy-Item $file "$out\profile"}
    }
    robocopy $src "$out\data" /E /R:1 /W:1 /NFL /NDL /NJH /NP
    if($LASTEXITCODE -ge 8){throw 'Failed to stage local resources'}
    Copy-Item target\debug\leonida-knavt.exe "$out\Leonida-Test.exe" -Force
}
