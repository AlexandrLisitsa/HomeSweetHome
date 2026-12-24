# DTEK monitor -- the Windows side of the bundle.
#
# Copies payload.tgz to Home Assistant over its SSH add-on ("Terminal & SSH" or
# "Advanced SSH & Web Terminal") and runs install.sh there. Double-click
# Install.cmd rather than running this directly.
#
#   install.ps1                         the target from target.json, if built in
#   install.ps1 -HaHost 192.168.1.50    another address
#   install.ps1 -User root              another SSH username
#   install.ps1 -Uninstall              remove what an install added
#   install.ps1 -CleanCache             also drop saved DTEK session & map cache
#   install.ps1 -KeyFile C:\key         log in with a key instead of the password
#   install.ps1 -AskPassword            type the password, ignore the built-in one
#   install.ps1 -DryRun                 log what it would connect to, then stop
#
# target.json (written by tools/build_dtek_bundle.py) names the box, so the
# person installing types nothing. Without it, the address is asked for.
#
# THE PASSWORD. A bundle may carry the add-on's password in target.json
# ("password"). Windows' OpenSSH takes no password on the command line, so it
# is handed over the way OpenSSH itself supports: SSH_ASKPASS names a one-line
# .cmd in %TEMP% that prints it, and SSH_ASKPASS_REQUIRE=force makes ssh ask
# that program instead of the console. The file is deleted when this script
# ends, however it ends. If the built-in password is refused, the same step is
# tried once more with OpenSSH's own console prompt. The password is never
# written to the log: target.json is logged with it masked.
#
# EVERY step is logged, with a timestamp, to the console and to
# dtek-monitor-<mode>-<time>.log next to this script, including everything the
# box prints and OpenSSH's own connection log. If something goes wrong, that
# one file is the bug report.
#
# ASCII only: Windows PowerShell 5.1 reads a script without a BOM as ANSI.

param(
    [string]$HaHost,
    [int]$Port = 0,
    [string]$User,
    [string]$KeyFile,
    [switch]$Uninstall,
    [switch]$CleanCache,
    [switch]$AskPassword,
    [switch]$DryRun
)

$ErrorActionPreference = "Continue"
# The box speaks UTF-8 (the address is Cyrillic); without this the log is
# mojibake in the OEM code page.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Mode = if ($Uninstall) { "uninstall" } else { "install" }
$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$LogPath = Join-Path $Here "dtek-monitor-$Mode-$Stamp.log"
$SshLog = Join-Path $env:TEMP "dtek-monitor-ssh-$Stamp.log"
$AskPass = Join-Path $env:TEMP "dtek-monitor-askpass-$Stamp.cmd"
$Step = "start"

function Log([string]$Message) {
    $line = "{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $Message
    Write-Host $line
    Add-Content -Path $LogPath -Value $line -Encoding UTF8
}

function Step([string]$Name) {
    $script:Step = $Name
    Log "== $Name"
}

# The askpass file holds the password: it goes, and so do the variables that
# point at it, before anything else happens.
function Drop-AskPass {
    Remove-Item $AskPass -ErrorAction SilentlyContinue
    Remove-Item Env:SSH_ASKPASS -ErrorAction SilentlyContinue
    Remove-Item Env:SSH_ASKPASS_REQUIRE -ErrorAction SilentlyContinue
}

function Finish([int]$Code, [string]$Message) {
    Drop-AskPass
    if ($Code -eq 0) {
        Log $Message
        Log "done. Log: $LogPath"
    } else {
        Log "ERROR: $Message"
        Log "FAILED during: $script:Step"
        Log "Send this file to whoever gave you the bundle: $LogPath"
    }
    Write-Host ""
    exit $Code
}

# OpenSSH writes its own connection log here (-E); fold it into ours.
function Append-SshLog {
    if (Test-Path $SshLog) {
        Log "-- OpenSSH log --"
        Get-Content -Path $SshLog -Encoding UTF8 | ForEach-Object { Log "ssh| $_" }
        Remove-Item $SshLog -ErrorAction SilentlyContinue
    }
}

# --- context, logged first so every report starts the same way -------------
Step "context"
Log "mode: $Mode"
Log "bundle folder: $Here"
Log ("windows: {0}   powershell: {1}" -f [Environment]::OSVersion.VersionString, $PSVersionTable.PSVersion)
Get-ChildItem -Path $Here -File | ForEach-Object { Log ("  {0,-28} {1,9} bytes" -f $_.Name, $_.Length) }

Step "preflight"
$Payload = Join-Path $Here "payload.tgz"
if (-not (Test-Path $Payload)) {
    Finish 1 "payload.tgz is not next to install.ps1. Unzip the whole archive first (right-click > Extract All), then run Install.cmd from the extracted folder."
}
Log ("payload.tgz sha256 {0}" -f (Get-FileHash -Path $Payload -Algorithm SHA256).Hash.ToLower())

# Windows' own OpenSSH first: a Git or Cygwin ssh on PATH may not understand
# Windows paths, the console password prompt or SSH_ASKPASS.
$Ssh = Join-Path $env:WINDIR "System32\OpenSSH\ssh.exe"
if (-not (Test-Path $Ssh)) {
    $found = Get-Command ssh.exe -ErrorAction SilentlyContinue
    if ($found) { $Ssh = $found.Source }
}
if (-not (Test-Path $Ssh)) {
    Finish 1 "OpenSSH Client is not installed. Settings > System > Optional features > Add a feature > OpenSSH Client, then run this again."
}
Log "ssh: $Ssh"
$ver = & $Ssh -V 2>&1 | ForEach-Object { "$_" }
Log "openssh: $ver"

Step "target"
# Each value: the command line first, then target.json, then a question or
# a default. Where each one came from is logged next to it.
$TargetFile = Join-Path $Here "target.json"
$Baked = $null
if (Test-Path $TargetFile) {
    try {
        $raw = Get-Content -Path $TargetFile -Raw -Encoding UTF8
        $Baked = $raw | ConvertFrom-Json
        $shown = ($raw -replace '"password"\s*:\s*"[^"]*"', '"password": "***"') -replace '\s+', ' '
        Log "target.json: $shown"
    } catch {
        Log "  target.json is unreadable ($($_.Exception.Message)); asking instead"
    }
} else {
    Log "no target.json in the bundle; asking"
}

$HostFrom = "command line"
if (-not $HaHost -and $Baked -and $Baked.host) { $HaHost = $Baked.host; $HostFrom = "target.json" }
if (-not $HaHost) {
    Write-Host ""
    Write-Host "Address of Home Assistant: the part of its web address before :8123,"
    Write-Host "for example homeassistant.local or 192.168.1.50."
    $HaHost = Read-Host "Home Assistant address [homeassistant.local]"
    if (-not $HaHost) { $HaHost = "homeassistant.local" }
    $HostFrom = "typed"
}
$HaHost = $HaHost.Trim() -replace '^https?://', '' -replace '[:/].*$', ''

$PortFrom = "command line"
if ($Port -eq 0 -and $Baked -and $Baked.port) { $Port = [int]$Baked.port; $PortFrom = "target.json" }
if ($Port -eq 0) { $Port = 22; $PortFrom = "default" }

# root for Terminal & SSH; Advanced SSH & Web Terminal logs in as the username
# in its Configuration, `hassio` unless changed.
$UserFrom = "command line"
if (-not $User -and $Baked -and $Baked.user) { $User = $Baked.user; $UserFrom = "target.json" }
if (-not $User) { $User = "root"; $UserFrom = "default" }

$Password = $null
if ($Baked -and $Baked.password -and -not $KeyFile -and -not $AskPassword) { $Password = [string]$Baked.password }

Log "host: $HaHost ($HostFrom)"
Log "ssh port: $Port ($PortFrom)"
Log "user: $User ($UserFrom)"
Log ("login: {0}" -f $(if ($KeyFile) { "key $KeyFile" } elseif ($Password) { "built-in password (from target.json, not logged)" } else { "password typed at OpenSSH's prompt" }))
if ($DryRun) {
    Finish 0 "dry run: would connect to $User@${HaHost} port $Port. Nothing was contacted."
}

Step "reach $HaHost"
try {
    $ips = [System.Net.Dns]::GetHostAddresses($HaHost) | ForEach-Object { $_.IPAddressToString }
    Log "  resolves to: $($ips -join ', ')"
} catch {
    Finish 1 "cannot resolve $HaHost ($($_.Exception.Message)). Use the IP address instead: Settings > System > Network in Home Assistant shows it."
}
$tcp = New-Object System.Net.Sockets.TcpClient
try {
    $ok = $tcp.ConnectAsync($HaHost, $Port).Wait(5000)
} catch {
    $ok = $false
    Log "  $($_.Exception.InnerException.Message)"
}
$tcp.Close()
if (-not $ok) {
    Finish 1 "nothing answers on $HaHost port $Port. Is the Terminal & SSH add-on started, and is its port set to $Port under the add-on's Configuration > Network?"
}
Log "  port $Port is open"

$Target = "$User@$HaHost"
# -v -E: OpenSSH's own account of the connection (host key, auth methods, why
# it gave up) goes to $SshLog, and from there into this log. Without it a
# refused login reads only "Connection closed".
#
# Ciphers/MACs: Advanced SSH & Web Terminal allows no chacha20, so Windows'
# OpenSSH (9.5, LibreSSL) falls back to aes128-ctr with umac-128-etm -- and that
# pair fails on Windows with "Corrupted MAC on input" every time (found on the
# real add-on image, 26.10.2026). AES-GCM first carries its own integrity and
# needs no MAC; the ctr+sha2-etm fallback is what that add-on also offers.
$SshArgs = @("-p", "$Port", "-o", "StrictHostKeyChecking=accept-new", "-o", "ConnectTimeout=15",
    "-o", "Ciphers=aes256-gcm@openssh.com,aes128-gcm@openssh.com,aes256-ctr,aes128-ctr",
    "-o", "MACs=hmac-sha2-256-etm@openssh.com,hmac-sha2-512-etm@openssh.com,hmac-sha2-256,hmac-sha2-512",
    "-v", "-E", $SshLog)
if ($KeyFile) { $SshArgs += @("-i", $KeyFile) }

# The built-in password, as OpenSSH's askpass. One try per connection: a wrong
# password should fall through to the typed prompt, not be repeated.
function Use-AskPass {
    # cmd's echo: ^ escapes its own metacharacters. The builder only allows a
    # safe set, this is belt and braces.
    $echo = $Password -replace '([\^&|<>()%!])', '^$1'
    Set-Content -Path $AskPass -Value "@echo off`r`necho $echo" -Encoding ASCII
    $env:SSH_ASKPASS = $AskPass
    $env:SSH_ASKPASS_REQUIRE = "force"
}
function AuthArgs([bool]$Built) {
    if ($Built) { @("-o", "NumberOfPasswordPrompts=1", "-o", "PreferredAuthentications=password,keyboard-interactive") } else { @() }
}

function Quote([string]$Arg) {
    if ($Arg -match '[\s"]') { '"' + ($Arg -replace '"', '\"') + '"' } else { $Arg }
}

# Was the failure a refused login (try the typed prompt) or something else?
function Was-Refused {
    if (-not (Test-Path $SshLog)) { return $false }
    return [bool](Select-String -Path $SshLog -Pattern "Permission denied|Authentication failed|Too many authentication failures" -Quiet)
}

$UseBuilt = [bool]$Password
if ($UseBuilt) { Use-AskPass }

Step "copy the payload"
# ssh reading the file on stdin rather than scp: scp has no -E, so its
# failures could not be logged. Start-Process hands the file over as raw bytes;
# piping it through PowerShell would re-encode it as text.
function Copy-Payload([bool]$Built) {
    if (-not $Built -and -not $KeyFile) { Write-Host "Type the add-on's password when asked (the screen stays blank while you type)." }
    $CopyArgs = $SshArgs + (AuthArgs $Built) + @($Target, "cat > /tmp/dtek-monitor.tgz")
    Log "`$ ssh $($CopyArgs -join ' ') < payload.tgz$(if ($Built) { '   (built-in password)' })"
    $p = Start-Process -FilePath $Ssh -ArgumentList (($CopyArgs | ForEach-Object { Quote $_ }) -join " ") `
        -RedirectStandardInput $Payload -NoNewWindow -Wait -PassThru
    return $p.ExitCode
}
$rc = Copy-Payload $UseBuilt
Log "  copy exit $rc"
if ($rc -ne 0 -and $UseBuilt -and (Was-Refused)) {
    Append-SshLog
    Log "  the built-in password was refused; asking for it instead"
    Drop-AskPass
    $UseBuilt = $false
    $rc = Copy-Payload $false
    Log "  copy exit $rc"
}
Append-SshLog
if ($rc -ne 0) {
    Finish 1 "copying to Home Assistant failed (exit $rc) -- see the OpenSSH log lines above. Usually a wrong password, the add-on has no password set (its Configuration > password), or the add-on's username is not ${User}: run Install.cmd -User <that name>."
}

Step "run the installer on the box"
$ModeArgs = @()
if ($Uninstall) { $ModeArgs += "--uninstall" }
if ($CleanCache) { $ModeArgs += "--clean-cache" }
$ModeArg = $ModeArgs -join " "
# No quotes, no $ and no backslashes: they do not survive PowerShell -> ssh.
# The payload's size goes in first, so a short copy is visible in the log.
$Remote = "wc -c /tmp/dtek-monitor.tgz && rm -rf /tmp/dtek-monitor && mkdir -p /tmp/dtek-monitor && tar -xzf /tmp/dtek-monitor.tgz -C /tmp/dtek-monitor && sh /tmp/dtek-monitor/install.sh $ModeArg 2>&1"
$RunArgs = $SshArgs + (AuthArgs $UseBuilt)
Log "`$ ssh $($RunArgs -join ' ') $Target `"$Remote`"$(if ($UseBuilt) { '   (built-in password)' })"
if (-not $UseBuilt -and -not $KeyFile) { Write-Host "Type the add-on's password once more." }
& $Ssh @RunArgs $Target $Remote | ForEach-Object { Log "box| $_" }
$rc = $LASTEXITCODE
Log "  ssh exit $rc"
Append-SshLog
Drop-AskPass

if ($rc -eq 255) {
    Finish 1 "the SSH connection failed (exit 255) -- see the OpenSSH log lines above: usually a wrong password, or Home Assistant was reinstalled and its host key changed."
}
if ($rc -ne 0) {
    Finish 1 "the installer on Home Assistant failed (exit $rc); the box| lines above say where, and it kept its own copy of this log under /config/.dtek-monitor/logs."
}
if ($Uninstall) {
    Finish 0 "removed. The Shutdowns dashboard is gone from the sidebar."
}
Finish 0 "installed. Open http://${HaHost}:8123/dashboard-dtek/shutdowns (or Shutdowns in the sidebar)."
