<#
.SYNOPSIS
    Runs the generated Windows scripts on this machine and records what each one did.

.DESCRIPTION
    Every script is applied twice and, when it is reversible, reverted twice. Before and after each
    run the registry keys the script names, the start type and state of every service, every
    scheduled task and the hosts file are recorded, so the result shows:

    - what a script printed, and whether it printed to the error stream,
    - what applying it changed (nothing at all points at a script that silently does nothing),
    - whether applying it a second time changed anything more,
    - what was still different from the starting state after reverting it.

    The scripts change system settings, remove apps and turn off security features.
    Run this only on a disposable machine, such as a CI runner. It refuses to run elsewhere unless
    -Force is given.

    Written for Windows PowerShell 5.1, which is what the scripts themselves run on.
#>
[CmdletBinding()]
param(
    # Directory written by `generate.spec.ts`: `manifest.json` and `scripts\`.
    [Parameter(Mandatory = $true)] [string] $InputDirectory,
    [Parameter(Mandatory = $true)] [string] $OutputDirectory,
    [int] $ShardIndex = 0,
    [int] $ShardCount = 1,
    # Longest a single run of a script may take before it is killed.
    [int] $TimeoutSeconds = 900,
    # Comma-separated script numbers; when given, only those of the shard's scripts run.
    [string] $Only = '',
    # Comma-separated script numbers to leave out.
    [string] $Skip = '',
    [switch] $Force
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2

if (-not $Force -and $env:GITHUB_ACTIONS -ne 'true') {
    throw 'This changes system settings and removes apps. Run it on a disposable machine, or pass -Force.'
}

. (Join-Path $PSScriptRoot 'SystemState.ps1')

function Limit-Lines([string[]] $Lines) {
    $limit = 500
    $trimmed = @($Lines | ForEach-Object { if ($_.Length -gt 1500) { $_.Substring(0, 1500) + '...' } else { $_ } })
    if ($trimmed.Count -le $limit) { return $trimmed }
    $half = $limit / 2
    return @($trimmed | Select-Object -First $half) `
        + "... $($trimmed.Count - $limit) lines omitted ..." `
        + @($trimmed | Select-Object -Last $half)
}

function ConvertTo-NumberSet([string] $List) {
    $set = New-Object 'System.Collections.Generic.HashSet[int]'
    foreach ($item in ($List -split '[,\s]+' | Where-Object { $_ })) { [void] $set.Add([int] $item) }
    return ,$set
}

$InputDirectory = (Resolve-Path -LiteralPath $InputDirectory).Path
$scriptsDirectory = Join-Path $InputDirectory 'scripts'
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$resultsPath = Join-Path $OutputDirectory 'results.jsonl'
$utf8 = New-Object System.Text.UTF8Encoding($false)

# Windows PowerShell 5.1 emits a JSON array as one object; the parentheses make it enumerate.
$manifest = @(([IO.File]::ReadAllText((Join-Path $InputDirectory 'manifest.json')) | ConvertFrom-Json) | ForEach-Object { $_ })
# Named apart from the parameters: PowerShell variables ignore case, so `$only` would be `$Only`.
$onlyNumbers = ConvertTo-NumberSet $Only
$skipNumbers = ConvertTo-NumberSet $Skip
$selected = @($manifest | Where-Object {
    if ($skipNumbers.Contains([int] $_.index)) { return $false }
    if ($onlyNumbers.Count -gt 0 -and -not $onlyNumbers.Contains([int] $_.index)) { return $false }
    return (([int] $_.index) % $ShardCount) -eq $ShardIndex
})
# Scripts that cannot be undone run last, so they do not alter the machine for the others.
$selected = @($selected | Where-Object { $_.reversible }) + @($selected | Where-Object { -not $_.reversible })

$os = Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion'
$environment = [ordered] @{
    product = "$($os.ProductName)"
    displayVersion = "$($os.DisplayVersion)"
    build = "$($os.CurrentBuildNumber).$($os.UBR)"
    edition = "$($os.EditionID)"
    installationType = "$($os.InstallationType)"
    architecture = "$env:PROCESSOR_ARCHITECTURE"
    culture = (Get-UICulture).Name
    user = "$env:USERNAME"
    elevated = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)
    powershell = "$($PSVersionTable.PSVersion)"
    shard = "$ShardIndex/$ShardCount"
    scripts = $selected.Count
}
[IO.File]::WriteAllText((Join-Path $OutputDirectory 'environment.json'), ($environment | ConvertTo-Json), $utf8)
Write-Host ($environment | ConvertTo-Json -Compress)

if ($ShardIndex -eq 0) {
    # What this machine has before any script runs, to check the names the scripts target against.
    function Get-Names([scriptblock] $Query) {
        # The comma keeps a one-item result an array on its way out of the function.
        try { return , ([string[]] @(& $Query)) } catch { return , ([string[]] @("<error: $($_.Exception.Message)>")) }
    }
    $inventory = [ordered] @{
        services = Get-Names { Get-CimInstance Win32_Service | ForEach-Object { "$($_.Name)|$($_.StartMode)|$($_.State)" } }
        drivers = Get-Names { Get-CimInstance Win32_SystemDriver | ForEach-Object { "$($_.Name)|$($_.StartMode)|$($_.State)" } }
        tasks = Get-Names { (Get-SystemState @()).GetEnumerator() | Where-Object { $_.Key.StartsWith('task:') } | ForEach-Object { "$($_.Key.Substring(5))|$($_.Value)" } }
        apps = Get-Names { Get-AppxPackage -AllUsers | ForEach-Object { "$($_.Name)|$($_.PublisherId)|$($_.NonRemovable)" } }
        provisionedApps = Get-Names { Get-AppxProvisionedPackage -Online | ForEach-Object { "$($_.DisplayName)" } }
        capabilities = Get-Names { Get-WindowsCapability -Online | ForEach-Object { "$($_.Name)|$($_.State)" } }
        features = Get-Names { Get-WindowsOptionalFeature -Online | ForEach-Object { "$($_.FeatureName)|$($_.State)" } }
    }
    [IO.File]::WriteAllText((Join-Path $OutputDirectory 'inventory.json'), ($inventory | ConvertTo-Json), $utf8)
    Write-Host "Inventory: $(($inventory.Keys | ForEach-Object { "$_=$(@($inventory[$_]).Count)" }) -join ', ')"
}

$position = 0
foreach ($entry in $selected) {
    $position++
    $number = ([int] $entry.index).ToString('0000')
    Write-Host "[$position/$($selected.Count)] #$number $($entry.name)"
    $registryKeys = @($entry.registryKeys | Where-Object { $_ })
    $registryParentKeys = @($entry.registryParentKeys | Where-Object { $_ })
    $record = [ordered] @{
        index = [int] $entry.index
        id = "$($entry.id)"
        name = "$($entry.name)"
        level = $entry.level
        reversible = [bool] $entry.reversible
        runs = [ordered] @{}
        changes = [ordered] @{}
    }
    $phases = @('apply', 'apply')
    if ($entry.reversible) { $phases += @('revert', 'revert') }
    $initialState = Get-SystemState $registryKeys $registryParentKeys
    $previousState = $initialState
    $attempt = @{ apply = 0; revert = 0 }
    foreach ($phase in $phases) {
        $attempt[$phase]++
        $label = "$phase$($attempt[$phase])"
        $file = Join-Path $scriptsDirectory "$number.$phase.bat"
        $run = [BatchRunner]::Run($file, $scriptsDirectory, $TimeoutSeconds * 1000)
        $state = Get-SystemState $registryKeys $registryParentKeys
        $errorLines = @($run.Lines | Where-Object { $_.StartsWith('E ') }).Count
        $record.runs[$label] = [ordered] @{
            exitCode = $run.ExitCode
            timedOut = $run.TimedOut
            seconds = $run.Seconds
            errorLines = $errorLines
            output = [string[]] @(Limit-Lines $run.Lines)
        }
        $record.changes[$label] = [string[]] @(Compare-SystemState $previousState $state)
        $previousState = $state
        Write-Host ("    {0,-8} {1,6}s exit={2} lines={3} errors={4} changes={5}{6}" -f `
            $label, $run.Seconds, $run.ExitCode, $run.Lines.Count, $errorLines, `
            $record.changes[$label].Count, $(if ($run.TimedOut) { ' TIMED OUT' } else { '' }))
    }
    if ($entry.reversible) {
        # What reverting left behind, compared with the machine before the script ran.
        $record.changes['residual'] = [string[]] @(Compare-SystemState $initialState $previousState)
        if ($record.changes['residual'].Count -gt 0) {
            Write-Host "    residual after revert: $($record.changes['residual'].Count)"
        }
    }
    [IO.File]::AppendAllText($resultsPath, (($record | ConvertTo-Json -Depth 6 -Compress) + "`n"), $utf8)
}
Write-Host "Ran $($selected.Count) scripts. Results: $resultsPath"
