<#
.SYNOPSIS
    Applies whole presets on this machine and checks that Windows still works.

.DESCRIPTION
    `run.ps1` tests each script alone. This applies them together, the way a visitor does: the full
    "Standard" preset, then the full "Strict" preset, then it reverts "Strict" (which contains
    "Standard"). Before and after each step it tries what no preset may break: name resolution,
    HTTPS, Windows Update, Microsoft Defender, the firewall, the Microsoft Store, search, the
    sign-in services and Edge. At the end it compares the machine with the state it started in.

    Each step can run in its own process with -Step, in the order "before", "standard.apply",
    "strict.apply", "strict.revert", "report". The workflow does that, because a machine that stops
    answering takes its log with it, and then the last finished step shows where it happened.

    "report" fails when something that worked before does not work after a step, or when a preset does
    not run to its end. Differences that stay after the revert are reported, not counted as a failure:
    the machine changes on its own, and some scripts restore the Windows default instead of a value
    that the image had set.

    The scripts change system settings. Run this only on a disposable machine, such as a CI runner.
    It refuses to run elsewhere unless -Force is given. It cannot show what a restart changes.

    Written for Windows PowerShell 5.1, which is what the scripts themselves run on.
#>
[CmdletBinding()]
param(
    # Directory written by `generate.spec.ts`: `manifest.json` and `presets\`.
    [Parameter(Mandatory = $true)] [string] $InputDirectory,
    [Parameter(Mandatory = $true)] [string] $OutputDirectory,
    # Longest a whole preset may take before it is killed.
    [int] $TimeoutSeconds = 3600,
    [ValidateSet('all', 'before', 'standard.apply', 'strict.apply', 'strict.revert', 'report')] [string] $Step = 'all',
    [switch] $Force
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2

if (-not $Force -and $env:GITHUB_ACTIONS -ne 'true') {
    throw 'This changes system settings. Run it on a disposable machine, or pass -Force.'
}

. (Join-Path $PSScriptRoot 'SystemState.ps1')

# The images contain hundreds of extra PowerShell modules. On `windows-11-arm`, a new PowerShell process
# searched them for 22 seconds before its first cmdlet, so a preset (hundreds of processes) ran into the
# time limit. Search only the folders that a normal PC has.
$env:PSModulePath = "$env:ProgramFiles\WindowsPowerShell\Modules;$env:SystemRoot\system32\WindowsPowerShell\v1.0\Modules"
if ($Step -in 'all', 'before') {
    foreach ($attempt in 1..3) {
        $duration = Measure-Command { powershell.exe -NoProfile -Command 'Write-Host 1' }
        Write-Host "Start of PowerShell, attempt $($attempt): $([Math]::Round($duration.TotalSeconds, 1)) seconds"
    }
}

# Each check returns a short text on success and throws on failure. It runs in its own process, so
# that it can be stopped when it hangs and does not reuse a connection from an earlier step.
$checks = [ordered] @{
    'DNS' = {
        (Resolve-DnsName -Name 'www.microsoft.com' -Type A -DnsOnly -ErrorAction Stop | Select-Object -First 1).Name
    }
    'HTTPS' = {
        foreach ($url in 'https://github.com', 'https://www.microsoft.com') {
            $status = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 60).StatusCode
            if ($status -ne 200) { throw "$url answered $status" }
        }
        'ok'
    }
    'Windows Update: search' = {
        $searcher = (New-Object -ComObject Microsoft.Update.Session).CreateUpdateSearcher()
        $result = $searcher.Search("IsInstalled=0 and Type='Software'")
        if ($result.ResultCode -ne 2) { throw "Result code $($result.ResultCode)" }
        'search succeeded'
    }
    'Windows Update: services can start' = {
        foreach ($name in 'wuauserv', 'UsoSvc', 'BITS', 'CryptSvc', 'TrustedInstaller', 'DoSvc') {
            if ((Get-CimInstance Win32_Service -Filter "Name='$name'").StartMode -eq 'Disabled') { throw "$name is disabled" }
        }
        'ok'
    }
    'Defender: protection' = {
        $status = Get-MpComputerStatus -ErrorAction Stop
        foreach ($name in 'AMServiceEnabled', 'AntivirusEnabled', 'RealTimeProtectionEnabled', 'BehaviorMonitorEnabled', 'IoavProtectionEnabled') {
            if (-not $status.$name) { throw "$name is off" }
        }
        "platform $($status.AMProductVersion)"
    }
    'Defender: signature update' = {
        # The service can still be starting when protection was just turned on.
        foreach ($attempt in 1..4) {
            try { Update-MpSignature -ErrorAction Stop; return "ok, attempt $attempt" } catch { $problem = $_; Start-Sleep -Seconds 15 }
        }
        throw $problem
    }
    'Defender: detects the EICAR test file' = {
        # The standard harmless test text, split so that this file itself is not detected.
        $path = Join-Path $env:TEMP "check-$([Guid]::NewGuid()).com"
        $text = 'X5O!P%@AP[4\PZX54(P^)7CC)7}$EICAR' + '-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'
        $since = Get-Date
        try { [IO.File]::WriteAllText($path, $text) } catch { return 'blocked while writing' }
        foreach ($attempt in 1..20) {
            Start-Sleep -Seconds 2
            if (-not (Test-Path -LiteralPath $path)) { return 'removed' }
            $detections = @(Get-MpThreatDetection -ErrorAction SilentlyContinue | Where-Object { $_.InitialDetectionTime -ge $since })
            if ($detections.Count -gt 0) { return 'detected' }
        }
        Remove-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
        throw 'The test file was not detected.'
    }
    'Firewall' = {
        if ((Get-Service mpssvc).Status -ne 'Running') { throw 'The service is not running' }
        $off = @(Get-NetFirewallProfile -PolicyStore ActiveStore | Where-Object { "$($_.Enabled)" -ne 'True' })
        if ($off.Count -gt 0) { throw "Off for: $(($off | ForEach-Object { $_.Name }) -join ', ')" }
        'on for all profiles'
    }
    'Store: services can start' = {
        foreach ($name in 'AppXSvc', 'ClipSVC', 'InstallService', 'LicenseManager') {
            if ((Get-CimInstance Win32_Service -Filter "Name='$name'").StartMode -eq 'Disabled') { throw "$name is disabled" }
        }
        'ok'
    }
    'Store: app is installed' = {
        $app = Get-AppxPackage -AllUsers -Name 'Microsoft.WindowsStore'
        if (-not $app) { throw 'Not installed' }
        "$(@($app)[0].Version)"
    }
    'Store: catalog answers' = {
        $output = & winget.exe show --id 9WZDNCRFJ3PZ --source msstore --accept-source-agreements --disable-interactivity 2>&1
        if ($LASTEXITCODE -ne 0) { throw "winget exit code $LASTEXITCODE $(@($output) | Select-Object -Last 1)" }
        'ok'
    }
    'Search: index answers' = {
        if ((Get-Service WSearch).Status -ne 'Running') { Start-Service WSearch -ErrorAction Stop }
        $connection = New-Object System.Data.OleDb.OleDbConnection "Provider=Search.CollatorDSO;Extended Properties='Application=Windows';"
        $connection.Open()
        try {
            $command = New-Object System.Data.OleDb.OleDbCommand 'SELECT TOP 1 System.ItemName FROM SystemIndex', $connection
            [void] $command.ExecuteScalar()
        } finally { $connection.Close() }
        'ok'
    }
    'Sign-in: services can start' = {
        foreach ($name in 'wlidsvc', 'TokenBroker', 'VaultSvc', 'KeyIso', 'NgcSvc', 'NgcCtnrSvc', 'SamSs', 'seclogon') {
            $service = Get-CimInstance Win32_Service -Filter "Name='$name'"
            if ($service -and $service.StartMode -eq 'Disabled') { throw "$name is disabled" }
        }
        foreach ($name in 'wlidsvc', 'TokenBroker') { Start-Service $name -ErrorAction Stop }
        'ok'
    }
    'Sign-in: Microsoft account hosts answer' = {
        foreach ($url in 'https://login.live.com', 'https://login.microsoftonline.com', 'https://account.microsoft.com') {
            [void] (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 60)
        }
        'ok'
    }
    'Edge: opens a page' = {
        $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
            Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
        if (-not $edge) { throw 'Edge is not installed' }
        $userData = Join-Path $env:TEMP "check-edge-$([Guid]::NewGuid())"
        $page = Join-Path $env:TEMP "check-edge-$([Guid]::NewGuid()).html"
        $arguments = "--headless=new --disable-gpu --no-first-run --user-data-dir=`"$userData`" --dump-dom https://example.com"
        $process = Start-Process -FilePath $edge -ArgumentList $arguments -RedirectStandardOutput $page -RedirectStandardError "$page.log" -PassThru
        if (-not $process.WaitForExit(90000)) { $process.Kill(); throw 'No answer within 90 seconds' }
        if ((Get-Content -LiteralPath $page -Raw) -notmatch 'Example Domain') { throw 'The page did not load' }
        'ok'
    }
    'Edge: updates are not blocked' = {
        foreach ($name in 'edgeupdate', 'edgeupdatem') {
            if ((Get-CimInstance Win32_Service -Filter "Name='$name'").StartMode -eq 'Disabled') { throw "$name is disabled" }
        }
        'ok'
    }
    'Local sign-in with a password' = {
        $name = 'preset-check'
        $password = "Aa1!$([Guid]::NewGuid().ToString('N').Substring(0, 10))"
        & net.exe user $name $password /add | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not create a test user' }
        try {
            Add-Type -AssemblyName System.DirectoryServices.AccountManagement
            $context = New-Object System.DirectoryServices.AccountManagement.PrincipalContext 'Machine'
            if (-not $context.ValidateCredentials($name, $password)) { throw 'Windows refused the password' }
        } finally { & net.exe user $name /delete | Out-Null }
        'ok'
    }
}

function Invoke-Checks {
    $jobs = [ordered] @{}
    foreach ($name in $checks.Keys) {
        $jobs[$name] = Start-Job -ScriptBlock ([scriptblock]::Create("`$ErrorActionPreference = 'Stop'; `$ProgressPreference = 'SilentlyContinue'; $($checks[$name])"))
    }
    $deadline = (Get-Date).AddMinutes(6)
    $results = [ordered] @{}
    foreach ($name in $jobs.Keys) {
        $job = $jobs[$name]
        $remaining = [Math]::Max(1, [int] ($deadline - (Get-Date)).TotalSeconds)
        if (-not (Wait-Job $job -Timeout $remaining)) {
            $results[$name] = 'FAILED: no answer in time'
            Stop-Job $job
        } else {
            try {
                $results[$name] = "ok: $(@(Receive-Job $job -ErrorAction Stop) | Select-Object -Last 1)"
            } catch {
                $results[$name] = "FAILED: $($_.Exception.Message)"
            }
        }
        Remove-Job $job -Force
    }
    return $results
}

# The runner images turn some of this off to save time. A visitor's computer has it on.
function Restore-ImageChanges {
    foreach ($entry in @{ wuauserv = 'Manual'; UsoSvc = 'Automatic'; WSearch = 'Automatic'; BITS = 'Manual'; edgeupdate = 'Automatic'; edgeupdatem = 'Manual' }.GetEnumerator()) {
        Set-Service -Name $entry.Key -StartupType $entry.Value -ErrorAction SilentlyContinue
    }
    Start-Service WSearch -ErrorAction SilentlyContinue
    Set-NetFirewallProfile -All -Enabled True -ErrorAction SilentlyContinue
    try {
        Set-MpPreference -DisableRealtimeMonitoring $false -DisableBehaviorMonitoring $false -DisableIOAVProtection $false `
            -DisableScriptScanning $false -DisableArchiveScanning $false -ErrorAction Stop
        # The images leave out whole drives, where the test file would not be noticed. The Windows 11 ARM
        # machine stops responding after a few minutes without this, before any script ran, so it keeps them.
        $excluded = @((Get-MpPreference).ExclusionPath | Where-Object { $_ })
        $isServer = (Get-CimInstance Win32_OperatingSystem).ProductType -ne 1
        if ($isServer -and $excluded.Count -gt 0) { Remove-MpPreference -ExclusionPath $excluded -ErrorAction Stop }
    } catch {
        Write-Host "Defender could not be turned on: $($_.Exception.Message)"
    }
    Start-Sleep -Seconds 20
}

$InputDirectory = (Resolve-Path -LiteralPath $InputDirectory).Path
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$utf8 = New-Object System.Text.UTF8Encoding($false)
$manifest = @(([IO.File]::ReadAllText((Join-Path $InputDirectory 'manifest.json')) | ConvertFrom-Json) | ForEach-Object { $_ })
$inPresets = @($manifest | Where-Object { $_.level })
$registryKeys = @($inPresets | ForEach-Object { $_.registryKeys } | Where-Object { $_ } | Sort-Object -Unique)
$registryParentKeys = @($inPresets | ForEach-Object { $_.registryParentKeys } | Where-Object { $_ } | Sort-Object -Unique)

function Get-PresetState {
    $state = Get-SystemState $registryKeys $registryParentKeys
    foreach ($app in (Get-AppxPackage -AllUsers)) { $state["app:$($app.Name)"] = 'installed' }
    foreach ($feature in (Get-WindowsOptionalFeature -Online)) { $state["feature:$($feature.FeatureName)"] = "$($feature.State)" }
    # Windows starts and stops services by itself, so only the start type counts here.
    foreach ($name in @($state.Keys | Where-Object { $_.StartsWith('running:') })) { [void] $state.Remove($name) }
    return $state
}

$stateFile = Join-Path $OutputDirectory 'initial-state.xml'

function Read-Record {
    $names = 'before', 'standard.apply', 'strict.apply', 'strict.revert'
    return @($names | ForEach-Object { Join-Path $OutputDirectory "$_.json" } | Where-Object { Test-Path -LiteralPath $_ } |
        ForEach-Object { [IO.File]::ReadAllText($_) | ConvertFrom-Json })
}

function Write-Record([System.Collections.IDictionary] $record) {
    [IO.File]::WriteAllText((Join-Path $OutputDirectory "$($record.step).json"), ($record | ConvertTo-Json -Depth 6), $utf8)
}

function Write-Checks($results) {
    foreach ($name in $results.Keys) { Write-Host "  $name - $($results[$name])" }
}

function Invoke-Before {
    Restore-ImageChanges
    Get-PresetState | Export-Clixml -LiteralPath $stateFile
    $results = Invoke-Checks
    Write-Checks $results
    Write-Record ([ordered] @{ step = 'before'; checks = $results })
}

function Invoke-Preset([string] $name) {
    $file = Join-Path $InputDirectory "presets\$name.bat"
    $run = [BatchRunner]::Run($file, $env:TEMP, $TimeoutSeconds * 1000)
    [IO.File]::WriteAllLines((Join-Path $OutputDirectory "$name.log"), $run.Lines, $utf8)
    # The file prints a heading for each script and ends with `pause`, whose text depends on the language.
    $expected = @([IO.File]::ReadAllLines($file) | Where-Object { $_ -match '^echo --- ' }).Count
    $started = @($run.Lines | Where-Object { $_ -match '^O --- ' }).Count
    $summary = [ordered] @{
        exitCode = $run.ExitCode; timedOut = $run.TimedOut; seconds = $run.Seconds; scripts = $expected; started = $started
        errorLines = @($run.Lines | Where-Object { $_.StartsWith('E ') -and $_.Trim() -ne 'E' }).Count
        finished = (-not $run.TimedOut) -and $run.ExitCode -eq 0 -and $started -eq $expected
    }
    Write-Host ($summary | ConvertTo-Json -Compress)
    $changes = [string[]] @(Compare-SystemState (Import-Clixml -LiteralPath $stateFile) (Get-PresetState) 2000)
    $results = Invoke-Checks
    Write-Checks $results
    Write-Record ([ordered] @{ step = $name; run = $summary; checks = $results; changes = $changes })
}

function Write-Report {
    $records = Read-Record
    $before = @($records | Where-Object { $_.step -eq 'before' })[0].checks
    $problems = New-Object 'System.Collections.Generic.List[string]'
    foreach ($name in 'standard.apply', 'strict.apply', 'strict.revert') {
        $record = @($records | Where-Object { $_.step -eq $name })
        if ($record.Count -eq 0) { $problems.Add("$name has no result"); continue }
        if (-not $record[0].run.finished) { $problems.Add("$name did not run to its end") }
        foreach ($check in $before.PSObject.Properties) {
            $after = $record[0].checks.$($check.Name)
            if ($check.Value.StartsWith('ok') -and -not $after.StartsWith('ok')) { $problems.Add("$($check.Name) stopped working after ${name}: $after") }
        }
    }
    $reverted = @($records | Where-Object { $_.step -eq 'strict.revert' })
    if ($reverted.Count -gt 0) {
        # An empty key has no effect. Windows and the scripts leave many of them.
        $residual = @($reverted[0].changes | Where-Object { $_ -notmatch '=> <key>$' -and $_ -notmatch '^\+ reg:.*\\ = $' })
        Write-Host "Different from the start after the revert: $($residual.Count), and $($reverted[0].changes.Count - $residual.Count) empty registry keys"
        $residual | ForEach-Object { Write-Host "  $_" }
    }
    $untested = @($before.PSObject.Properties | Where-Object { -not $_.Value.StartsWith('ok') } | ForEach-Object { $_.Name })
    if ($untested.Count -gt 0) {
        Write-Host "`n::warning::Not tested, because it did not work before any script ran: $($untested -join '; ')"
    }
    if ($problems.Count -gt 0) {
        $problems | ForEach-Object { Write-Host "::error::$_" }
        return 1
    }
    Write-Host "`nEverything that worked before still works."
    return 0
}

if ($Step -in 'all', 'before') { Invoke-Before }
foreach ($name in 'standard.apply', 'strict.apply', 'strict.revert') {
    if ($Step -in 'all', $name) { Write-Host "`n=== $name"; Invoke-Preset $name }
}
if ($Step -in 'all', 'report') { exit (Write-Report) }
exit 0
