<#
.SYNOPSIS
    Runs batch files and records the state of this machine. Loaded by `run.ps1` and `run-presets.ps1`.

    Written for Windows PowerShell 5.1, which is what the scripts themselves run on.
#>

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading;

public sealed class BatchRunResult
{
    public int ExitCode;
    public bool TimedOut;
    public double Seconds;
    public string[] Lines;
}

public static class BatchRunner
{
    // Runs a batch file the way a double click does, with no console input, and returns its output
    // with each line marked as standard output ("O ") or standard error ("E ").
    public static BatchRunResult Run(string batchFile, string workingDirectory, int timeoutMilliseconds)
    {
        var lines = new List<string>();
        var gate = new object();
        var startInfo = new ProcessStartInfo
        {
            FileName = Environment.ExpandEnvironmentVariables(@"%SystemRoot%\System32\cmd.exe"),
            Arguments = "/d /s /c \"\"" + batchFile + "\"\"",
            WorkingDirectory = workingDirectory,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        var result = new BatchRunResult();
        var watch = Stopwatch.StartNew();
        using (var process = new Process { StartInfo = startInfo })
        {
            process.OutputDataReceived += (sender, e) => { if (e.Data != null) { lock (gate) { lines.Add("O " + e.Data); } } };
            process.ErrorDataReceived += (sender, e) => { if (e.Data != null) { lock (gate) { lines.Add("E " + e.Data); } } };
            process.Start();
            process.StandardInput.Close(); // `pause` and any unexpected prompt read end-of-file
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            if (!process.WaitForExit(timeoutMilliseconds))
            {
                result.TimedOut = true;
                KillTree(process.Id);
                process.WaitForExit(15000);
            }
            watch.Stop();
            // A program the script left running keeps the pipes open, so wait briefly for the
            // remaining output instead of waiting for the pipes to close.
            Thread.Sleep(300);
            try { process.CancelOutputRead(); } catch (InvalidOperationException) { }
            try { process.CancelErrorRead(); } catch (InvalidOperationException) { }
            result.ExitCode = process.HasExited ? process.ExitCode : -1;
        }
        result.Seconds = Math.Round(watch.Elapsed.TotalSeconds, 1);
        lock (gate) { result.Lines = lines.ToArray(); }
        return result;
    }

    private static void KillTree(int processId)
    {
        var startInfo = new ProcessStartInfo
        {
            FileName = Environment.ExpandEnvironmentVariables(@"%SystemRoot%\System32\taskkill.exe"),
            Arguments = "/F /T /PID " + processId,
            UseShellExecute = false,
            CreateNoWindow = true,
        };
        using (var killer = Process.Start(startInfo)) { killer.WaitForExit(30000); }
    }
}
'@

function New-StateMap {
    return New-Object 'System.Collections.Generic.Dictionary[string,string]' ([StringComparer]::OrdinalIgnoreCase)
}

function Format-RegistryData($Data) {
    if ($null -eq $Data) { return '' }
    if ($Data -is [byte[]]) {
        $hex = ($Data | Select-Object -First 64 | ForEach-Object { $_.ToString('x2') }) -join ''
        return "$hex ($($Data.Length) bytes)"
    }
    if ($Data -is [string[]]) { return ($Data -join '|') }
    $text = "$Data"
    if ($text.Length -gt 400) { return $text.Substring(0, 400) + "... ($($text.Length) characters)" }
    return $text
}

function Add-RegistryKeyState($State, [string] $Path) {
    $separator = $Path.IndexOf('\')
    $hive = switch ($Path.Substring(0, $separator)) {
        'HKLM' { [Microsoft.Win32.Registry]::LocalMachine }
        'HKCU' { [Microsoft.Win32.Registry]::CurrentUser }
        'HKCR' { [Microsoft.Win32.Registry]::ClassesRoot }
        'HKU' { [Microsoft.Win32.Registry]::Users }
    }
    $key = $null
    try {
        $key = $hive.OpenSubKey($Path.Substring($separator + 1), $false)
    } catch {
        $State["reg:$Path"] = "<unreadable: $($_.Exception.GetType().Name)>"
        return
    }
    if ($null -eq $key) {
        $State["reg:$Path"] = '<absent>'
        return
    }
    try {
        $State["reg:$Path"] = '<key>'
        foreach ($name in $key.GetValueNames()) {
            $kind = try { "$($key.GetValueKind($name))" } catch { 'Unknown' }
            $data = try {
                Format-RegistryData $key.GetValue($name, $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
            } catch { '<unreadable>' }
            $State["reg:$Path!$name"] = "${kind}:$data"
        }
        $subKeys = @($key.GetSubKeyNames() | Sort-Object)
        if ($subKeys.Count -le 60) {
            $State["reg:$Path\"] = $subKeys -join '|'
        } else {
            foreach ($subKey in $subKeys) { $State["reg:$Path\$subKey"] = '<key>' }
        }
    } finally {
        $key.Close()
    }
}

$script:taskService = New-Object -ComObject Schedule.Service
$script:taskService.Connect()

function Add-TaskState($State, $Folder) {
    foreach ($task in $Folder.GetTasks(1)) { # 1: include hidden tasks
        $State["task:$($task.Path)"] = "enabled=$($task.Enabled)"
    }
    foreach ($child in $Folder.GetFolders(0)) {
        Add-TaskState $State $child
    }
}

$alwaysWatchedKeys = @(
    'HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment',
    'HKCU\Environment'
)

# Records the values in every direct subkey, for scripts that go through them in a loop.
function Add-RegistrySubKeyStates($State, [string] $Path) {
    if (-not $State.ContainsKey("reg:$Path\")) { return } # Absent, or more subkeys than are worth recording
    foreach ($subKey in ($State["reg:$Path\"] -split '\|' | Where-Object { $_ })) {
        Add-RegistryKeyState $State "$Path\$subKey"
    }
}

function Get-SystemState([string[]] $RegistryKeys, [string[]] $RegistryParentKeys = @()) {
    $state = New-StateMap
    foreach ($path in ($RegistryKeys + $alwaysWatchedKeys)) {
        Add-RegistryKeyState $state $path
    }
    foreach ($path in $RegistryParentKeys) {
        Add-RegistrySubKeyStates $state $path
    }
    $services = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey('SYSTEM\CurrentControlSet\Services')
    foreach ($name in $services.GetSubKeyNames()) {
        $service = $null
        try { $service = $services.OpenSubKey($name) } catch { continue }
        if ($null -eq $service) { continue }
        $start = $service.GetValue('Start')
        if ($null -ne $start) { $state["service:$name"] = "start=$start" }
        $service.Close()
    }
    $services.Close()
    foreach ($service in (Get-Service -ErrorAction SilentlyContinue)) {
        $state["running:$($service.Name)"] = "$($service.Status)"
    }
    try {
        Add-TaskState $state $script:taskService.GetFolder('\')
    } catch {
        $state['task:<error>'] = "$($_.Exception.Message)"
    }
    $hostsPath = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
    if (Test-Path -LiteralPath $hostsPath) {
        $hosts = @(Get-Content -LiteralPath $hostsPath -ErrorAction SilentlyContinue)
        $blocked = @($hosts | Where-Object { $_ -match '^\s*0\.0\.0\.0\s|^\s*127\.0\.0\.1\s|^\s*::1?\s' })
        $state['hosts'] = "$($hosts.Count) lines, $($blocked.Count) entries"
    } else {
        $state['hosts'] = '<absent>'
    }
    return $state
}

function Compare-SystemState($Before, $After, [int] $Limit = 200) {
    $changes = New-Object 'System.Collections.Generic.List[string]'
    foreach ($name in $Before.Keys) {
        if (-not $After.ContainsKey($name)) {
            $changes.Add("- $name = $($Before[$name])")
        } elseif ($After[$name] -cne $Before[$name]) {
            $changes.Add("~ $name : $($Before[$name]) => $($After[$name])")
        }
    }
    foreach ($name in $After.Keys) {
        if (-not $Before.ContainsKey($name)) {
            $changes.Add("+ $name = $($After[$name])")
        }
    }
    $sorted = @($changes | Sort-Object)
    if ($sorted.Count -gt $Limit) {
        return @($sorted | Select-Object -First $Limit) + "... $($sorted.Count - $Limit) more changes"
    }
    return $sorted
}
