# Build-DtekBundle.ps1 -- one-command packager for the friend's dtek-monitor zip.
#
# Uses a local user profile outside git (%USERPROFILE%\.config\dtek-monitor\profiles\<name>.json)
# so future upgrades after editing the card or poller take a single command:
#
#   .\HomeAssistant\tools\Build-DtekBundle.ps1
#
# First-time profile setup from an older bundle zip:
#
#   .\HomeAssistant\tools\Build-DtekBundle.ps1 -FromZip "$env:USERPROFILE\Downloads\dtek-monitor-bulbs.zip" -SaveProfile
#
# Options:
#   -Profile <name>    profile name or path (default: friend)
#   -FromZip <path>    seed target, password and address from an earlier zip
#   -SaveProfile       persist resolved target/address/password under %USERPROFILE%\.config\dtek-monitor\profiles
#   -Out <path>        override output zip file path or directory
#   -SyncMapFromHa     refresh HomeAssistant/config/www/dtek-map-data.json from HA via SSH before packing
#   -NoPassword        omit password from target.json in the generated zip
#   -SkipTests         skip test_dtek_bundle.py before building
#   -OpenFolder        select the finished zip in Windows Explorer
#
# ASCII only: Windows PowerShell 5.1 reads a script without a BOM as ANSI.

param(
    [string]$Profile = "friend",
    [string]$FromZip,
    [switch]$SaveProfile,
    [string]$Out,
    [switch]$SyncMapFromHa,
    [switch]$NoPassword,
    [switch]$SkipTests,
    [switch]$OpenFolder
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ToolsDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$HaDir = Split-Path -Parent $ToolsDir
$Builder = Join-Path $ToolsDir "build_dtek_bundle.py"
$Tester = Join-Path $ToolsDir "test_dtek_bundle.py"
$MapDataPath = Join-Path $HaDir "config\www\dtek-map-data.json"
$RepoProfilesDir = Join-Path $ToolsDir "dtek_bundle\profiles"
$UserProfilesDir = Join-Path $env:USERPROFILE ".config\dtek-monitor\profiles"

function Find-Python {
    foreach ($cand in @("python", "python3")) {
        $cmd = Get-Command $cand -ErrorAction SilentlyContinue
        if ($cmd) { return @{ Exe = $cmd.Source; Prefix = @() } }
    }
    $py = Get-Command "py" -ErrorAction SilentlyContinue
    if ($py) { return @{ Exe = $py.Source; Prefix = @("-3") } }
    throw "Python 3 was not found on PATH."
}

$PyInfo = Find-Python
$PyExe = $PyInfo.Exe
$PyPrefix = $PyInfo.Prefix

function Invoke-Py([string[]]$PyArgs) {
    $all = $PyPrefix + $PyArgs
    & $PyExe @all
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed with exit code ${LASTEXITCODE}: $PyExe $($PyArgs -join ' ')"
    }
}

if ($SyncMapFromHa) {
    $haSsh = if ($env:HA_SSH) { $env:HA_SSH } else { "ha" }
    Write-Host "== Syncing dtek-map-data.json from $haSsh ..."
    $tmpMap = [System.IO.Path]::GetTempFileName()
    try {
        $raw = & ssh -o BatchMode=yes $haSsh "cat /config/www/dtek-map-data.json"
        if ($LASTEXITCODE -ne 0 -or -not $raw) {
            throw "Failed to fetch /config/www/dtek-map-data.json over ssh ($haSsh)."
        }
        $text = ($raw -join "`n") + "`n"
        [System.IO.File]::WriteAllText($tmpMap, $text, (New-Object System.Text.UTF8Encoding($false)))
        $checkScript = "import json,sys; d=json.load(open(sys.argv[1], encoding='utf-8')); assert isinstance(d.get('hromadas'), list) and d['hromadas']; print('synced map generated_at=' + str(d.get('generated_at')))"
        Invoke-Py @("-c", $checkScript, $tmpMap)
        Move-Item -Path $tmpMap -Destination $MapDataPath -Force
    } finally {
        Remove-Item -Path $tmpMap -ErrorAction SilentlyContinue
    }
}

if (-not $SkipTests) {
    Write-Host "== Running bundle checks (test_dtek_bundle.py) ..."
    Invoke-Py @($Tester)
}

function Test-ProfileExists([string]$NameOrPath) {
    if (Test-Path $NameOrPath -PathType Leaf) { return $true }
    if ($NameOrPath.EndsWith(".json") -or $NameOrPath.Contains("/") -or $NameOrPath.Contains("\")) { return $false }
    if (Test-Path (Join-Path $RepoProfilesDir "$NameOrPath.json") -PathType Leaf) { return $true }
    if (Test-Path (Join-Path $UserProfilesDir "$NameOrPath.json") -PathType Leaf) { return $true }
    return $false
}

if (-not $FromZip -and -not (Test-ProfileExists $Profile)) {
    Write-Host ""
    Write-Host "ERROR: Profile '$Profile' does not exist yet." -ForegroundColor Red
    Write-Host "Initialize it once from the friend's previous zip (saved outside git):"
    Write-Host "  .\HomeAssistant\tools\Build-DtekBundle.ps1 -Profile `"$Profile`" -FromZip `"$env:USERPROFILE\Downloads\dtek-monitor-bulbs.zip`" -SaveProfile"
    exit 1
}

$BuildArgs = @($Builder)
if ($Profile) { $BuildArgs += @("--profile", $Profile) }
if ($FromZip) { $BuildArgs += @("--from-zip", $FromZip) }
if ($SaveProfile) { $BuildArgs += @("--save-profile", $Profile) }
if ($Out) { $BuildArgs += @("--out", $Out) }
if ($NoPassword) { $BuildArgs += "--no-password" }

Write-Host "== Building dtek-monitor bundle ..."
$lines = & $PyExe @($PyPrefix + $BuildArgs)
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}
$lines | ForEach-Object { Write-Host $_ }

$zipPath = $null
foreach ($line in $lines) {
    if ($line -match '^built\s+(.+)$') {
        $zipPath = $Matches[1].Trim()
        break
    }
}

if ($zipPath -and (Test-Path $zipPath)) {
    $fi = Get-Item $zipPath
    $kb = [Math]::Round($fi.Length / 1024.0, 1)
    Write-Host ""
    Write-Host "Ready to send to friend:"
    Write-Host "  File: $zipPath ($kb KB)"
    Write-Host "  Friend steps: Unzip (Extract All) -> double-click Install.cmd"
    if ($OpenFolder) {
        Start-Process explorer.exe -ArgumentList ("/select,`"" + $zipPath + "`"")
    }
}
