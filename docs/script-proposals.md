# Script proposals

Candidate scripts for the collections, produced by auditing the current Windows, macOS and Linux
privacy and hardening surfaces against the scripts already in the catalog.

Nothing here is in the catalog yet. Each entry carries a ready-to-paste YAML block, the category it
belongs under, and the sources it was verified against.

Reference URLs are written as code spans rather than links, so that adding a proposal does not put
a hundred vendor URLs into the repository's dead-link check. Convert them to proper reference-style
links, preferring archived copies, when an entry is moved into a collection.

## Status of each entry

- **Vetted** - checked for duplication against the existing collections, confirmed to still exist
  and still have the documented effect on current OS versions, and reviewed for safety and working
  code.
- **Unvetted** - researched but not yet put through that second pass. Do not merge an unvetted entry
  without checking it: the vetting pass rejected 6 of the 41 entries it reviewed, including one that
  was already covered more completely by an existing script.

## Rules these proposals follow

- Nothing that disables Windows Update, code signing, Gatekeeper, SIP, FileVault or antivirus. Those
  belong to the existing, clearly-labelled "Privacy over security" section.
- Nothing that can leave a machine unbootable, unpatchable or unable to log in.
- Every entry is reversible, and the revert restores the real documented default rather than a guess.
- `recommend: standard` only where a typical user loses no functionality; `strict` where privacy is
  traded for convenience; omitted entirely for anything niche, opinionated or risky.

## Vetted proposals (10)

All Windows. The macOS and Linux proposals were vetted in December 2026: the ones that passed are in the
catalog, the others are listed below as rejected or as waiting for a test on a Mac. The unvetted entries that
remain are for Windows.

### Hardening (8)

#### Disable Windows Script Host

- **Category:** Security improvements
- **Recommendation:** `strict`
- **Applies to:** Windows 10 22H2 and Windows 11, all editions. Machine-scope, no SKU restriction. Note that a per-user HKCU value takes precedence over HKLM, so a user who set HKCU themselves keeps that setting.
- **Benefit:** Blocks execution of .vbs, .vbe, .js, .jse, .wsf and .wsh scripts through wscript.exe and cscript.exe, machine-wide. This is one of the oldest and still most-used malware delivery paths on Windows (mail attachments, USB shortcut worms, archive droppers) and Microsoft has deprecated VBScript, so almost nothing legitimate on a personal machine needs it.
- **Side effects:** Some installers and vendor maintenance tools run helper .vbs scripts and will fail with "Windows Script Host access is disabled on this machine". Administrative scripts you wrote in VBScript or JScript stop running. Revert (or temporarily revert) before running such installers. Does not affect PowerShell, batch files or .NET applications.
- **Vetting note:** DUPLICATE: grep 'Windows Script Host', 'script host' => 0 hits. grep wscript/cscript found only unrelated uses (windows.yaml:2534 and the RemoveShortcutFiles function at 39842). New. OBSOLETE/INEFFECTIVE: the `Enabled` DWORD under `HKLM\SOFTWARE\Microsoft\Windows Script Host\Settings` is still the mechanism that produces the 'Windows Script Host access is disabled on this machine' error; the cited TechNet archive doc is old but the key is unchanged, and it is read by wscript.exe/cscript.exe directly, not by a Group Policy client extension, so it applies on Home. `https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features` confirms citation [2]: "VBScript is deprecated. In future releases of Windows, VBScript will be available as a feature on demand before its removal from the operating system." The Wow6432Node write is correct, not redundant: SysWOW64\wscript.exe is a 32-bit process and its HKLM\SOFTWARE reads are redirected to Wow6432Node. UNSAFE: does not touch updates, code signing, Defender, or boot. It does NOT break MSI installers generically: msiexec hosts VBScript custom actions itself and does not consult this value. BROKEN CODE: compiled clean. Verified the generated code handles the spaces in the key path: `reg add 'HKLM\SOFTWARE\Microsoft\Windows Script Host\Settings' /v 'Enabled' /t 'REG_DWORD' /d "$data" /f`. That is single-quoted, so path-with-spaces safe, and it has no locale dependency. WHY correctedYaml: two real gaps in the proposal's docs. (1) An intra-catalog conflict the proposal misses: windows.yaml:2534 ('Remove Windows product key from registry') runs `cscript.exe //nologo "%SYSTEMROOT%\System32\slmgr.vbs" /cpky`, which fails once this script is applied; `winrm.cmd` (which shells to winrm.vbs) breaks too. (2) The proposal notes HKCU precedence in its `appliesTo` metadata but not in the user-facing docs, where it belongs. correctedYaml adds both cautions plus a clarification that other script hosts are unaffected; the call block is unchanged. recommend strict confirmed.
- **Sources:**
  - `https://learn.microsoft.com/en-au/previous-versions/tn-archive/ee198684(v=technet.10`)
  - `https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features`

```yaml
            -
                name: Disable Windows Script Host
                recommend: strict # Some installers, vendor tools and built-in .vbs helpers (slmgr.vbs, winrm.cmd) stop working
                docs: |-
                    This script stops Windows from running script files through Windows Script Host.

                    **Windows Script Host** runs `VBScript` and `JScript` files with `wscript.exe` and
                    `cscript.exe` [1]. File types such as `.vbs`, `.vbe`, `.js`, `.jse`, `.wsf` and `.wsh` all
                    go through it.

                    This is one of the oldest and still most common ways malware runs on Windows: a script
                    arrives as a mail attachment, on a USB stick or inside an archive, the user double-clicks
                    it, and Windows Script Host runs it with the user's rights. Microsoft has also deprecated
                    VBScript and plans to make it an optional feature before removing it, so very little
                    legitimate software on a personal computer still needs it [2].

                    When the setting is on and a script is started, Windows shows: "Windows Script Host access
                    is disabled on this machine. Contact your administrator for details." This message also
                    appears when the script is started from a batch file or by typing
                    `cscript.exe c:\scripts\myscript.vbs` [1].

                    ### Technical details

                    The script creates `Enabled` as a `REG_DWORD` with the data `0` under
                    `HKLM\SOFTWARE\Microsoft\Windows Script Host\Settings` [1]. The value does not exist by
                    default, and its absence means scripts are allowed [1]. The 32-bit view under
                    `HKLM\SOFTWARE\Wow6432Node\...` is set as well, so the 32-bit copies of `wscript.exe` and
                    `cscript.exe` in `SysWOW64` are covered too.

                    Only `wscript.exe` and `cscript.exe` read this setting. Other script hosts, such as the
                    one inside Windows Installer packages, are not affected.

                    > **Caution:**
                    > - Some installers and vendor maintenance tools run helper `.vbs` scripts and fail while
                    >   this setting is on. Revert the script, install the software, then apply it again.
                    > - Built-in Windows helper scripts stop working while this setting is on. Examples are
                    >   `slmgr.vbs`, used for licence and activation tasks, and `winrm.cmd`, which runs
                    >   `winrm.vbs`. Other scripts in this collection that call `cscript.exe` also fail, so
                    >   revert this script before you use them.
                    > - Your own `VBScript` or `JScript` administration scripts stop running.
                    > - A per-user value under `HKCU\SOFTWARE\Microsoft\Windows Script Host\Settings` takes
                    >   precedence, so a user who already set that value keeps their own setting.
                    > - `PowerShell`, batch files and normal programs are not affected.

                    If you do not run this script, any `.vbs` or `.js` file you open runs immediately with
                    your own user rights.

                    [1]: https://learn.microsoft.com/en-au/previous-versions/tn-archive/ee198684(v=technet.10) "Disabling Windows Script Host | Microsoft Learn"
                    [2]: https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features "Deprecated features in the Windows client | Microsoft Learn"
                call:
                    -
                        function: SetRegistryValue
                        parameters:
                            keyPath: HKLM\SOFTWARE\Microsoft\Windows Script Host\Settings
                            valueName: Enabled
                            dataType: REG_DWORD
                            data: "0"
                            deleteOnRevert: 'true' # Missing by default; absence means Windows Script Host is allowed
                    -
                        function: SetRegistryValue
                        parameters:
                            # 32-bit view, used by the "SysWOW64" copies of "wscript.exe" and "cscript.exe"
                            keyPath: HKLM\SOFTWARE\Wow6432Node\Microsoft\Windows Script Host\Settings
                            valueName: Enabled
                            dataType: REG_DWORD
                            data: "0"
                            deleteOnRevert: 'true' # Missing by default; absence means Windows Script Host is allowed
```

#### Enable strict Authenticode signature verification

- **Category:** Security improvements
- **Recommendation:** not recommended (opt-in only)
- **Applies to:** Windows 10 22H2 and Windows 11, all editions and all supported Windows Server releases. Machine-scope, no SKU restriction. Microsoft's original advisory 2915720 publishes the value as REG_SZ "1"; REG_DWORD 1 is also honoured, so a maintainer may prefer DWORD for manageability.
- **Benefit:** Turns on the opt-in fix for CVE-2013-3900. Without it, WinVerifyTrust ignores extra data appended inside the WIN_CERTIFICATE structure of a signed executable, so an attacker can staple a malicious payload onto a legitimately signed .exe, .dll or .sys and Windows still reports it as validly signed. With the fix, such files are treated as unsigned.
- **Side effects:** Any binary that carries non-conforming data in its signature blob is reported as unsigned. This affects some older installers and self-extracting archives, and it can make AppLocker or Software Restriction Policy rules that match on publisher stop matching. There is no per-application exclusion; the switch is system-wide. Microsoft decided in 2014 not to make this the default for exactly this compatibility reason.
- **Vetting note:** DUPLICATE: grep Wintrust, EnableCertPadding, certpadding => 0 hits. New. OBSOLETE/INEFFECTIVE: verified via `https://learn.microsoft.com/en-us/answers/questions/5858974/cve-2013-3900-mitigation-compatibility-concerns-wi`, which quotes the MSRC advisory (the MSRC SPA itself returns no body to a fetcher). Confirmed it is still dormant/opt-in: "The underlying functionality for stricter verification remains in place, however, and can be enabled at customer discretion" and "will reside on the system but will be dormant functionality until enabled." Confirmed the exact registry layout the proposal writes, including the REG_SZ type: HKLM\Software\Microsoft\Cryptography\Wintrust\Config and HKLM\Software\Wow6432Node\Microsoft\Cryptography\Wintrust\Config, "EnableCertPaddingCheck"="1". Confirmed the side effects: "Non-conforming binaries will appear unsigned and, therefore, be rendered untrusted" and "Any AppLocker rule that depends on files being signed, or expects a specific publisher, may be impacted" (same for Software Restriction Policy). Both architecture paths are genuinely needed because each loads its own wintrust.dll. UNSAFE: this is the riskiest of the three signature-related proposals, and the proposal handles it correctly by shipping with no `recommend` key at all, so it lands in no preset and is explicit opt-in. It does not disable code signing; it makes verification stricter. It cannot break patching (Windows servicing does not rely on non-conforming padding). The one substantive residual risk (silently invalidating AppLocker/SRP publisher rules, i.e. weakening a security control) is documented in the proposal's own caution block. Minor deviation from the advisory: the advisory says to remove the key to disable, whereas deleteOnRevert removes only the value and leaves an empty `Config` key. Functionally identical (absence of the value = relaxed check), so not a defect. BROKEN CODE: compiled clean; two SetRegistryValue calls, declared parameters only, REG_SZ matches the advisory's .reg file. correctedRecommend 'none' just makes the proposal's own (correct) omission explicit.
- **Sources:**
  - `https://msrc.microsoft.com/update-guide/vulnerability/CVE-2013-3900`
  - `https://learn.microsoft.com/en-us/answers/questions/5858974/cve-2013-3900-mitigation-compatibility-concerns-wi`

```yaml
            -
                name: Enable strict Authenticode signature verification
                docs: |-
                    This script makes Windows check the digital signature of programs more strictly.

                    Windows uses the `WinVerifyTrust` function to decide whether a program file is correctly
                    signed. The Authenticode file format allows extra, unchecked data inside the signature
                    block of a signed file [1]. An attacker can therefore take a program that is correctly
                    signed by a trusted company, append their own code inside that unchecked area, and Windows
                    still reports the file as validly signed [1]. This is tracked as `CVE-2013-3900` [1].

                    Microsoft released the stricter check in December 2013, but decided in July 2014 not to
                    make it the default because of compatibility. It stays available as an opt-in setting in
                    all supported Windows releases, including Windows 10 and Windows 11 [1].

                    With the setting on, Windows no longer accepts extra data inside the signature block and
                    reports such files as unsigned [1].

                    ### Technical details

                    The script creates the `EnableCertPaddingCheck` value with the data `1` in both:

                    - `HKLM\SOFTWARE\Microsoft\Cryptography\Wintrust\Config` (64-bit code)
                    - `HKLM\SOFTWARE\Wow6432Node\Microsoft\Cryptography\Wintrust\Config` (32-bit code)

                    Both paths are needed because each architecture loads its own copy of `wintrust.dll` [1].
                    The value is created as `REG_SZ` with the text `1`, matching the registry file that
                    Microsoft published with the advisory [1]. Neither key exists by default, and their
                    absence means the relaxed check is used [1].

                    > **Caution:**
                    > - Programs whose signature block holds extra data are reported as unsigned. Some older
                    >   installers and self-extracting archives are affected [1].
                    > - `AppLocker` and Software Restriction Policy rules that match on the publisher may stop
                    >   matching those files [1].
                    > - There is no exception list; the setting applies to the whole system [1].

                    If you do not run this script, Windows keeps accepting signed programs that carry extra,
                    unchecked content inside their signature.

                    [1]: https://msrc.microsoft.com/update-guide/vulnerability/CVE-2013-3900 "WinVerifyTrust Signature Validation Vulnerability (CVE-2013-3900) | Microsoft Security Response Center"
                call:
                    -
                        function: SetRegistryValue
                        parameters:
                            keyPath: HKLM\SOFTWARE\Microsoft\Cryptography\Wintrust\Config
                            valueName: EnableCertPaddingCheck
                            dataType: REG_SZ
                            data: "1"
                            deleteOnRevert: 'true' # Key and value are missing by default; absence means the relaxed check
                    -
                        function: SetRegistryValue
                        parameters:
                            # 32-bit view, needed because each architecture loads its own copy of "wintrust.dll"
                            keyPath: HKLM\SOFTWARE\Wow6432Node\Microsoft\Cryptography\Wintrust\Config
                            valueName: EnableCertPaddingCheck
                            dataType: REG_SZ
                            data: "1"
                            deleteOnRevert: 'true' # Key and value are missing by default; absence means the relaxed check
```

#### Configure Kernel DMA Protection to block incompatible external devices

- **Category:** Security improvements
- **Recommendation:** not recommended (opt-in only)
- **Applies to:** Windows 10, version 1809 and later, and Windows 11: Pro, Enterprise, Education, IoT Enterprise / IoT Enterprise LTSC. Requires firmware support for Kernel DMA Protection; otherwise the policy has no effect.
- **Benefit:** Changes the Kernel DMA Protection enumeration policy from the default "only after log in or screen unlock" to "block all", so an external Thunderbolt or PCIe device that cannot be sandboxed by the IOMMU is never enumerated, not even after you sign in. This closes the classic drive-by DMA attack where a malicious dock, external GPU enclosure or Thunderbolt device reads or writes system memory directly.
- **Side effects:** External DMA-capable peripherals whose drivers do not support DMA remapping stop working entirely: some Thunderbolt docks, external GPU enclosures, capture cards and Thunderbolt-to-PCIe adapters. Needs a restart. The policy is inert unless the firmware supports and enables Kernel DMA Protection (check the "Kernel DMA Protection" line in msinfo32), and it does not cover 1394, PCMCIA or ExpressCard devices. Policy CSP lists Pro, Enterprise, Education and IoT Enterprise, not Home.
- **Vetting note:** DUPLICATE: grep 'Kernel DMA', DmaGuard, DeviceEnumerationPolicy, Thunderbolt => no live script (the single 'Thunderbolt' hit is unrelated prose). New. OBSOLETE/INEFFECTIVE: verified against `https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-dmaguard.` Every claim checks out verbatim: Allowed values "0 | Block all (Most restrictive)", "1 (Default) | Only after log in/screen unlock", "2 | Allow all (Least restrictive)"; "Default Value | 1"; Registry Key Name "Software\Policies\Microsoft\Windows\Kernel DMA Protection"; "This policy requires a system reboot to take effect"; "This policy only takes effect when Kernel DMA Protection is supported and enabled by the system firmware ... check the Kernel DMA Protection field in the Summary page of MSINFO32.exe"; "Note this policy doesn't apply to 1394, PCMCIA or ExpressCard devices"; Editions "Pro / Enterprise / Education / IoT Enterprise" (no Home) on "Windows 10, version 1809 [10.0.17763] and later". So deleteOnRevert correctly restores the documented default of 1, and the proposal's docs do not overstate the SKU or firmware caveats. UNSAFE: real risk of losing a Thunderbolt dock (and with it dock-attached keyboard/mouse/Ethernet) on a laptop whose peripheral drivers lack DMA remapping. That is why `recommend` is correctly omitted: it enters no preset and only an informed user selecting it individually is affected, and the caution block names docks, eGPU enclosures and TB-to-PCIe adapters. It cannot break boot (internal devices are unaffected), updates, or any security control. BROKEN CODE: compiled clean; verified the generated command handles the spaces in 'Kernel DMA Protection': `reg add 'HKLM\SOFTWARE\Policies\Microsoft\Windows\Kernel DMA Protection' /v 'DeviceEnumerationPolicy' ...`, which is single-quoted and locale-independent. correctedRecommend 'none' makes the proposal's own omission explicit.
- **Sources:**
  - `https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-dmaguard`
  - `https://learn.microsoft.com/en-us/windows-hardware/drivers/pci/enabling-dma-remapping-for-device-drivers`

```yaml
            -
                name: Configure Kernel DMA Protection to block incompatible external devices
                docs: |-
                    This script makes Windows refuse external plug-in devices that cannot be safely contained.

                    Some external ports, such as `Thunderbolt`, let a plugged-in device read and write computer
                    memory directly. **Kernel DMA Protection** uses the chipset's I/O memory management unit
                    to fence such a device into a small memory area, so it cannot read the rest of memory [1].

                    Devices whose drivers do not support this fencing cannot be contained. By default Windows
                    allows them once you have signed in or unlocked the screen [1]. This script changes the
                    policy to **Block all**, so those devices are never used [1].

                    ### Technical details

                    The script sets
                    `HKLM\SOFTWARE\Policies\Microsoft\Windows\Kernel DMA Protection!DeviceEnumerationPolicy`
                    to `0`. The documented values are `0` (block all, most restrictive), `1` (only after log
                    in or screen unlock, the default) and `2` (allow all, least restrictive) [1].

                    > **Caution:**
                    > - External devices that need direct memory access and whose drivers do not support
                    >   memory fencing stop working. Examples are some `Thunderbolt` docks, external graphics
                    >   enclosures and `Thunderbolt`-to-`PCIe` adapters.
                    > - The change needs a restart [1].
                    > - The policy only has an effect when the computer's firmware supports and has enabled
                    >   Kernel DMA Protection. You can check this on the summary page of `MSINFO32.exe` [1].
                    > - The policy does not cover 1394, `PCMCIA` or `ExpressCard` devices [1].
                    > - Microsoft lists this policy for Pro, Enterprise, Education and IoT Enterprise
                    >   editions [1].

                    If you do not run this script, an external device that cannot be contained is still
                    accepted as soon as you sign in.

                    [1]: https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-dmaguard "DmaGuard Policy CSP - DeviceEnumerationPolicy | Microsoft Learn"
                call:
                    -
                        function: SetRegistryValue
                        parameters:
                            keyPath: HKLM\SOFTWARE\Policies\Microsoft\Windows\Kernel DMA Protection
                            valueName: DeviceEnumerationPolicy
                            dataType: REG_DWORD
                            data: "0" # 0: Block all, 1: Only after log in/screen unlock (default), 2: Allow all
                            deleteOnRevert: 'true' # Missing by default; absence means the documented default of "1"
                    -
                        function: ShowComputerRestartSuggestion
```

#### Enable attack surface reduction rules against driver and WMI abuse

- **Category:** Security improvements
- **Recommendation:** `strict`
- **Applies to:** Any Windows edition that includes Microsoft Defender Antivirus, including Windows 11 Home. Driver rule needs Windows 10 1709+, WMI rule 1903+. No Defender for Endpoint licence is needed to enforce the rules locally; only central reporting requires one.
- **Benefit:** Turns on two of the three Microsoft "standard protection" attack surface reduction rules, which Microsoft says can normally be enabled in Block mode without prior audit: block writing of known-vulnerable signed drivers to disk, and block WMI event-subscription persistence. These cover kernel-driver BYOVD attacks and one of the most common fileless persistence techniques.
- **Side effects:** The WMI rule should be tested where Microsoft Configuration Manager is in use because that client depends heavily on WMI. Both rules require Microsoft Defender Antivirus to be the active antivirus; they silently do nothing if Defender has been replaced or disabled (including by this project's "Privacy over security" scripts).
- **Update of 2026-12-25:** The third standard protection rule, which protects the memory of LSASS, was dropped from this entry. Microsoft states that it adds no protection when LSA protection is on, and Windows 11 24H2 turns LSA protection on by itself after an audit. The vetting note below still describes all three rules.
- **Vetting note:** DUPLICATE: grep AttackSurfaceReduction / attacksurface => 0 hits, and the existing `SetMpPreference` helper (windows.yaml:43163) only wraps Set/Remove-MpPreference for scalar properties (property/value), so it cannot express paired -Ids/-Actions arrays. Using RunPowerShell here is the right call, not a reinvention. New. OBSOLETE/INEFFECTIVE: verified against `https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference` (ms.date 2026-07-02, updated 2026-08-14). All three GUIDs are current and are exactly Microsoft's "Standard protection rules" group: 56a863a9-875e-4185-98a7-b882c64b5ce5 (Block abuse of exploited vulnerable signed drivers), 9e6c4e1f-7d60-472f-ba1a-a39ef669e4b2 (Block credential stealing from the Windows local security authority subsystem), e6db77e5-3df2-4cf1-b95a-636979351e5b (Block persistence through WMI event subscription). No deprecation notice on any of them. Licensing/edition claim confirmed verbatim: "ASR rules are a Microsoft Defender Antivirus feature that's available on any edition of Windows that includes Microsoft Defender Antivirus (for example, Windows 11 Home). You can configure ASR rules locally using PowerShell or Group Policy." The docs' three cautions are all doc-backed. LSASS rule: "This ASR rule produces a large volume of audit events, almost all of which are safe to ignore ... You can choose to skip the audit mode evaluation and proceed to block mode deployment", plus the Chrome-updater example and "If you enabled Local Security Authority (LSA) protection ... This ASR rule isn't required". WMI rule: "If you use Microsoft Configuration Manager, Microsoft recommends extensive testing of this ASR rule in Audit mode ... The Configuration Manager client relies heavily on WMI." Also correct that none of these three needs cloud protection. UNSAFE: no. It adds Defender rules rather than removing protection, and does not disable AV/updates/signing. The revert is scoped: Remove-MpPreference with the same three IDs, so user-configured rules survive. BROKEN CODE: this was the part I most doubted, so I checked the cmdlet surface and then compiled. Confirmed from `https://learn.microsoft.com/en-us/powershell/module/defender/remove-mppreference` that Remove-MpPreference genuinely accepts both `[-AttackSurfaceReductionRules_Ids <String[]>]` and `[-AttackSurfaceReductionRules_Actions <ASRRuleActionType[]>]`. The revert is not calling a non-existent parameter. Add-MpPreference confirmed the same pair. Then I injected the entry into windows.yaml, ran the CompositeApplicationLoader integration test (passes) and dumped the emitted batch line: the backtick continuations are correctly collapsed by the `inlinePowerShell` pipe (mergeLinesWithBacktick), and the result is valid single-line PowerShell: `if (-Not (Get-Command 'Add-MpPreference' ...)) { Write-Warning '...'; Exit 0; }; try { Add-MpPreference -AttackSurfaceReductionRules_Ids '...' -AttackSurfaceReductionRules_Actions Enabled,Enabled,Enabled -ErrorAction Stop; Write-Host '...'; } catch { ... }`. The Get-Command guard plus try/catch means it degrades to a warning, not an error, on a clean system with Defender absent/disabled, and there is no locale or path dependency. recommend strict confirmed, not overstated: the vulnerable-signed-driver rule blocks writing drivers such as WinRing0/RTCore64 to disk, which really does break common fan-control and hardware-monitoring tool installs, so this does not belong in the standard preset.
- **Sources:**
  - `https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference`
  - `https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-configure`
  - `https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/design/microsoft-recommended-driver-block-rules`

```yaml
            -
                name: Enable attack surface reduction rules against driver and WMI abuse
                recommend: strict # Low breakage, but blocks some hardware tools and needs Defender Antivirus active
                docs: |-
                    This script turns on two attack surface reduction rules of Microsoft Defender Antivirus.

                    **Attack surface reduction (ASR) rules** are a Microsoft Defender Antivirus feature that
                    blocks software behaviour attackers commonly rely on [1]. They work on any Windows edition
                    that includes Microsoft Defender Antivirus, including Windows 11 Home, and can be set
                    locally with PowerShell [1].

                    Both rules belong to the *standard protection* group. Microsoft states that these rules can
                    normally be switched to Block mode without an audit period first [2]:

                    - **Block abuse of exploited vulnerable signed drivers**
                      (`56a863a9-875e-4185-98a7-b882c64b5ce5`) stops a program from writing a known-vulnerable
                      signed driver to disk. Attackers bring such drivers with them to get code into the
                      Windows kernel and switch security software off [1].
                    - **Block persistence through WMI event subscription**
                      (`e6db77e5-3df2-4cf1-b95a-636979351e5b`) stops malware from using WMI event
                      subscriptions to start itself again after a restart without leaving a file behind [1].

                    ### Technical details

                    The script uses `Add-MpPreference` with `-AttackSurfaceReductionRules_Ids` and
                    `-AttackSurfaceReductionRules_Actions Enabled`, which adds these rules without touching
                    any rule you configured yourself [2]. Reverting uses `Remove-MpPreference` with the same
                    identifiers, which removes exactly these rules and leaves the rest alone [2].

                    > **Caution:**
                    > - The rules only work while Microsoft Defender Antivirus is the active antivirus [1]. If
                    >   Defender is replaced or switched off, the script has no effect.
                    > - If you use Microsoft Configuration Manager, test the WMI rule first, because its
                    >   client depends heavily on WMI [1].

                    If you do not run this script, these rules stay unconfigured, which is the Windows
                    default.

                    [1]: https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference "Attack surface reduction rules reference | Microsoft Learn"
                    [2]: https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-configure "Configure attack surface reduction rules and exclusions | Microsoft Learn"
                call:
                    function: RunPowerShell
                    parameters:
                        codeComment: Enable attack surface reduction rules against driver and WMI abuse
                        revertCodeComment: Remove attack surface reduction rules against driver and WMI abuse
                        code: |-
                            if (-Not (Get-Command 'Add-MpPreference' -ErrorAction SilentlyContinue)) {
                                Write-Warning 'Skipping, the "Add-MpPreference" command is not available on this system.'
                                Exit 0
                            }
                            try {
                                Add-MpPreference `
                                    -AttackSurfaceReductionRules_Ids '56a863a9-875e-4185-98a7-b882c64b5ce5','e6db77e5-3df2-4cf1-b95a-636979351e5b' `
                                    -AttackSurfaceReductionRules_Actions Enabled,Enabled `
                                    -ErrorAction Stop
                                Write-Host 'Successfully enabled the attack surface reduction rules.'
                            } catch {
                                Write-Warning "Could not enable the attack surface reduction rules, Defender may be disabled or absent: $($_.Exception.Message)"
                            }
                        revertCode: |-
                            if (-Not (Get-Command 'Remove-MpPreference' -ErrorAction SilentlyContinue)) {
                                Write-Warning 'Skipping, the "Remove-MpPreference" command is not available on this system.'
                                Exit 0
                            }
                            try {
                                Remove-MpPreference `
                                    -AttackSurfaceReductionRules_Ids '56a863a9-875e-4185-98a7-b882c64b5ce5','e6db77e5-3df2-4cf1-b95a-636979351e5b' `
                                    -AttackSurfaceReductionRules_Actions Enabled,Enabled `
                                    -ErrorAction Stop
                                Write-Host 'Successfully removed the attack surface reduction rules.'
                            } catch {
                                Write-Warning "Could not remove the attack surface reduction rules: $($_.Exception.Message)"
                            }
```

#### Enable attack surface reduction rules against Office and script threats

- **Category:** Security improvements
- **Recommendation:** `strict`
- **Applies to:** Any Windows edition that includes Microsoft Defender Antivirus, including Windows 11 Home. Windows 10 1709 or later for five of the rules, 1803 or later for none of them beyond that; all supported on Windows 11. Office rules are inert if Office is installed outside %ProgramFiles%.
- **Benefit:** Turns on six attack surface reduction rules that close the classic macro and script infection chain: Office apps spawning child processes, Office injecting code into other processes, VBA macros calling Win32 APIs, Office writing executable files to disk, executables and scripts dropped by mail or webmail, and JavaScript or VBScript launching downloaded executables. All six depend only on Defender Antivirus and AMSI, not on cloud protection, so they still work with cloud features turned off.
- **Side effects:** Line-of-business Office documents that legitimately start a command prompt, run PowerShell or call Win32 APIs from VBA stop working. The Office rules are only enforced when Office is installed under %ProgramFiles% or %ProgramFiles(x86)%. The Office code-injection rule needs Office restarted and is documented as incompatible with BeyondTrust Privilege Guard and Heimdal Security. Executables and scripts saved from mail or webmail become unrunnable, which can be surprising when you legitimately mail yourself an installer. Requires Microsoft Defender Antivirus to be active.
- **Vetting note:** DUPLICATE: same grep as above. No ASR rules anywhere in the catalog, and no overlap with the sibling proposal's three GUIDs. New. OBSOLETE/INEFFECTIVE: all six GUIDs verified current and correctly named against `https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference`, with no deprecation notices: d4f940ab-401b-4efc-aadc-ad5f3c50688a (Block all Office applications from creating child processes), 75668c1f-73b5-4cf0-bb93-3ecf5cb7cc84 (Block Office applications from injecting code into other processes), 92e97fa1-2edf-4476-bdd6-9dd0b4dddc7b (Block Win32 API calls from Office macros), 3b576869-a4ec-4529-8536-b80a7769e899 (Block Office applications from creating executable content), be9ba2d9-53ea-4cdc-84e5-9b1eeee46550 (Block executable content from email client and webmail), d3e037e1-3eb8-44c8-a917-57927947596d (Block JavaScript or VBScript from launching downloaded executable content). Critically, I checked the dependency column for each: all six list only 'Microsoft Defender Antivirus' (two also AMSI), and none lists Cloud Protection, so the proposal's claim that they keep working with cloud features off (which privacy.sexy users commonly disable) is accurate. This matters because three neighbouring rules I did NOT see proposed (obfuscated scripts, prevalence/age, advanced ransomware) do require cloud protection; the proposal correctly excluded them. Doc-backed cautions confirmed verbatim: "This rule is enforced only if Office is installed in the %ProgramFiles% or %ProgramFiles(x86)% locations" (child-process and injection rules), "This ASR rule requires restarting Microsoft 365 Apps (Office applications) for the configuration changes to take effect" and "incompatible with ... BeyondTrust Privilege Guard ... Heimdal security" (injection rule), and the email rule blocking "Executable files ... Script files ... Archive files". One small inaccuracy that does not affect behaviour: the docs say 'Block Office applications from creating executable content' is subject to the %ProgramFiles% restriction, but Microsoft states "This ASR rule isn't affected by the installation location of Office" for that specific rule. The proposal's blanket phrasing ('The Office rules are only enforced when...') is slightly over-broad but is a conservative overstatement of a limitation, not a false safety claim. UNSAFE: no. Adds Defender rules; disables nothing. Revert removes exactly these six IDs. BROKEN CODE: compiled into windows.yaml and the CompositeApplicationLoader integration test passes. Same verified cmdlet surface as the sibling (Add/Remove-MpPreference both accept the paired -Ids/-Actions arrays), six IDs paired with six Enabled actions as Microsoft requires ("If you add multiple rules as a comma-separated list, specify their states separately as a comma-separated list"), Get-Command guard plus try/catch so it warns rather than fails when Defender is absent. recommend strict confirmed: blocking executables saved from webmail and Office VBA Win32 calls is real, user-visible functionality loss.
- **Sources:**
  - `https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference`
  - `https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-configure`

```yaml
            -
                name: Enable attack surface reduction rules against Office and script threats
                recommend: strict # Blocks legitimate Office automation and executables saved from e-mail
                docs: |-
                    This script turns on six attack surface reduction rules that block the usual macro and
                    script infection chain.

                    **Attack surface reduction (ASR) rules** are a Microsoft Defender Antivirus feature that
                    blocks software behaviour attackers commonly rely on [1]. They work on any Windows edition
                    that includes Microsoft Defender Antivirus, including Windows 11 Home [1].

                    The rules this script turns on are [1]:

                    - **Block all Office applications from creating child processes**
                      (`d4f940ab-401b-4efc-aadc-ad5f3c50688a`). A malicious document normally starts a command
                      prompt or `PowerShell` to fetch the real payload.
                    - **Block Office applications from injecting code into other processes**
                      (`75668c1f-73b5-4cf0-bb93-3ecf5cb7cc84`). Microsoft states there is no known legitimate
                      business reason for this behaviour.
                    - **Block Win32 API calls from Office macros**
                      (`92e97fa1-2edf-4476-bdd6-9dd0b4dddc7b`). This stops a macro from running code in
                      memory without writing a file to disk.
                    - **Block Office applications from creating executable content**
                      (`3b576869-a4ec-4529-8536-b80a7769e899`). This stops a document from saving a program to
                      disk that would survive a restart.
                    - **Block executable content from email client and webmail**
                      (`be9ba2d9-53ea-4cdc-84e5-9b1eeee46550`). This covers programs, scripts and archives
                      that arrive by mail.
                    - **Block JavaScript or VBScript from launching downloaded executable content**
                      (`d3e037e1-3eb8-44c8-a917-57927947596d`). This breaks the common downloader script
                      pattern.

                    All six rules need only Microsoft Defender Antivirus, and two of them also the
                    Antimalware Scan Interface [1]. None of them needs cloud protection, so they keep working
                    if you have turned cloud features off for privacy.

                    ### Technical details

                    The script uses `Add-MpPreference` with `-AttackSurfaceReductionRules_Ids` and
                    `-AttackSurfaceReductionRules_Actions Enabled`, which adds these rules without touching
                    any rule you configured yourself [2]. Reverting uses `Remove-MpPreference` with the same
                    identifiers [2].

                    > **Caution:**
                    > - Office documents that legitimately start other programs, inject code or call Win32
                    >   functions from a macro stop working.
                    > - Programs, scripts and archives that you save out of a mail client or webmail cannot be
                    >   run any more.
                    > - The Office rules are only enforced when Office is installed under `%ProgramFiles%` or
                    >   `%ProgramFiles(x86)%` [1].
                    > - The code-injection rule needs Office restarted, and Microsoft lists it as incompatible
                    >   with BeyondTrust Privilege Guard and Heimdal security [1].
                    > - The rules only work while Microsoft Defender Antivirus is the active antivirus [1].

                    If you do not run this script, these rules stay unconfigured, which is the Windows
                    default.

                    [1]: https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-reference "Attack surface reduction rules reference | Microsoft Learn"
                    [2]: https://learn.microsoft.com/en-us/defender-endpoint/attack-surface-reduction-rules-configure "Configure attack surface reduction rules and exclusions | Microsoft Learn"
                call:
                    function: RunPowerShell
                    parameters:
                        codeComment: Enable attack surface reduction rules for Office and script threats
                        revertCodeComment: Remove attack surface reduction rules for Office and script threats
                        code: |-
                            if (-Not (Get-Command 'Add-MpPreference' -ErrorAction SilentlyContinue)) {
                                Write-Warning 'Skipping, the "Add-MpPreference" command is not available on this system.'
                                Exit 0
                            }
                            try {
                                Add-MpPreference `
                                    -AttackSurfaceReductionRules_Ids 'd4f940ab-401b-4efc-aadc-ad5f3c50688a','75668c1f-73b5-4cf0-bb93-3ecf5cb7cc84','92e97fa1-2edf-4476-bdd6-9dd0b4dddc7b','3b576869-a4ec-4529-8536-b80a7769e899','be9ba2d9-53ea-4cdc-84e5-9b1eeee46550','d3e037e1-3eb8-44c8-a917-57927947596d' `
                                    -AttackSurfaceReductionRules_Actions Enabled,Enabled,Enabled,Enabled,Enabled,Enabled `
                                    -ErrorAction Stop
                                Write-Host 'Successfully enabled the attack surface reduction rules.'
                            } catch {
                                Write-Warning "Could not enable the attack surface reduction rules, Defender may be disabled or absent: $($_.Exception.Message)"
                            }
                        revertCode: |-
                            if (-Not (Get-Command 'Remove-MpPreference' -ErrorAction SilentlyContinue)) {
                                Write-Warning 'Skipping, the "Remove-MpPreference" command is not available on this system.'
                                Exit 0
                            }
                            try {
                                Remove-MpPreference `
                                    -AttackSurfaceReductionRules_Ids 'd4f940ab-401b-4efc-aadc-ad5f3c50688a','75668c1f-73b5-4cf0-bb93-3ecf5cb7cc84','92e97fa1-2edf-4476-bdd6-9dd0b4dddc7b','3b576869-a4ec-4529-8536-b80a7769e899','be9ba2d9-53ea-4cdc-84e5-9b1eeee46550','d3e037e1-3eb8-44c8-a917-57927947596d' `
                                    -AttackSurfaceReductionRules_Actions Enabled,Enabled,Enabled,Enabled,Enabled,Enabled `
                                    -ErrorAction Stop
                                Write-Host 'Successfully removed the attack surface reduction rules.'
                            } catch {
                                Write-Warning "Could not remove the attack surface reduction rules: $($_.Exception.Message)"
                            }
```

#### Enable required SMB signing

- **Category:** Security improvements > Improve network security > Enable secure connections
- **Recommendation:** `strict`
- **Applies to:** Windows 10 22H2 and Windows 11, all editions. Machine-scope; the values are read by mrxsmb/srv2, not by a policy client extension, so they apply on Home as well. Note: I verified that Microsoft documents disabling on 24H2 by explicitly writing 0, which implies the 24H2 "required" default is not stored as a registry value; a maintainer should confirm on a real 24H2 image that the value is absent before relying on deleteOnRevert.
- **Benefit:** Requires SMB signing for both outgoing (client) and incoming (server) connections, which prevents tampering with file-sharing traffic and defeats SMB relay attacks. Windows 11 24H2 Pro, Enterprise and Education already require both by default, but Windows 10 22H2 and Windows 11 Home do not, so this brings older and Home systems up to the current Microsoft default.
- **Side effects:** Connections to third-party SMB servers that do not support signing fail with STATUS_INVALID_SIGNATURE (0xc000a000). Requiring signing also disables guest access to shares, which is how many consumer NAS boxes and router USB shares are reached, producing error 0x80070035 or the "unauthenticated guest access" message. Signing costs CPU, so large transfers can be slower. Needs a restart. Reverting deletes the values, which restores each Windows version's own built-in default rather than forcing "not required".
- **Vetting note:** DUPLICATE: grep RequireSecuritySignature, 'smb signing', SmbServerConfiguration => 0 hits. The four LanmanWorkstation hits (windows.yaml:13306-13310) are the SMBv1 script's `sc.exe config lanmanworkstation depend=` line, unrelated to signing. New. OBSOLETE/INEFFECTIVE: the proposal's own confidence was only 'likely' with an explicit maintainer ask, so I verified it rather than deferring. `https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing` (ms.date 2025-08-13) confirms the per-edition defaults exactly as the docs state: "Windows 11, version 24H2 Enterprise, Pro, and Education require both outbound and inbound SMB signing", "Windows Server 2025 requires outbound SMB signing only", "Windows 11, version 24H2 Home edition doesn't require outbound or inbound SMB signing". It also confirms both breakage claims verbatim: "Requiring SMB signing also disables guest access to shares", the "0xc000a000 / STATUS_INVALID_SIGNATURE" error, and "Error code: 0x80070035 The network path was not found" for guest-account devices, plus Microsoft's own position that the proposal echoes: "We don't recommend disabling SMB signing as a workaround for third-party servers." The RequireSecuritySignature values under LanmanWorkstation\Parameters and LanmanServer\Parameters are the long-standing backing store for the two 'Digitally sign communications (always)' security options and are read by the SMB redirector/server directly, so this is effective on Windows 10 and on Home, not just where the 24H2 management surface exists. On the author's open question (is the 24H2 'required' default stored as a registry value?): it does not matter for correctness. Deleting the value hands control back to the OS default in both directions ('required' on 24H2 Pro/Enterprise/Education, 'not required' on Windows 10 and Home), which is exactly what the docs claim and is strictly safer than writing 0 on revert. So deleteOnRevert is the right choice, and the residual uncertainty is not a defect. UNSAFE: significant but correctly scoped functionality loss (consumer NAS and router USB shares that rely on guest access become unreachable). It does not break boot, login, patching, or any security control; it strengthens one. The name carries the '(breaks unsigned NAS and guest shares)' warning, matching the catalog convention already used at windows.yaml:13877 ('Disable hidden remote file access via administrative shares (breaks remote system management software)'). BROKEN CODE: compiled clean at 28/32-space indentation under `category: Enable secure connections` (windows.yaml:13622); two SetRegistryValue calls plus ShowComputerRestartSuggestion, declared parameters only. recommend strict confirmed: this must not be in the standard preset.
- **Sources:**
  - `https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing-overview`
  - `https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing`
  - `https://techcommunity.microsoft.com/blog/filecab/accessing-a-third-party-nas-with-smb-in-windows-11-24h2-may-fail/4154300`

```yaml
                            -
                                name: Enable required SMB signing (breaks unsigned NAS and guest shares)
                                recommend: strict # Blocks third-party SMB servers without signing and disables guest share access
                                docs: |- # refactor-with-variables: Same • Compatibility Caution
                                    This script requires every file-sharing connection to be digitally signed.

                                    **SMB** is the protocol Windows uses for file and printer sharing. **SMB
                                    signing** adds a signature that contains a hash of the whole message and
                                    the identities of sender and receiver [1]. If someone changes the message
                                    on the way, the signature no longer matches, so tampering and relay
                                    attacks are detected and refused [1].

                                    Windows supports signing in every version, but only requires it in newer
                                    ones. Windows 11, version 24H2 Enterprise, Pro and Education require it
                                    for both outgoing and incoming connections, while Windows 11, version
                                    24H2 Home requires neither [2]. Windows 10 requires neither. This script
                                    applies the newer, stricter behaviour everywhere.

                                    ### Technical details

                                    The script sets both documented values to `1` [1]:

                                    - `HKLM\SYSTEM\CurrentControlSet\Services\LanManWorkstation\Parameters!RequireSecuritySignature`
                                      for outgoing connections.
                                    - `HKLM\SYSTEM\CurrentControlSet\Services\LanManServer\Parameters!RequireSecuritySignature`
                                      for incoming connections.

                                    Reverting deletes both values instead of writing `0`. On a clean system
                                    the values are absent and the operating system applies its own default,
                                    which is "required" on Windows 11, version 24H2 Pro, Enterprise and
                                    Education and "not required" on Windows 10 and Windows 11 Home [2].
                                    Deleting therefore restores the real default of your Windows version
                                    rather than forcing the weaker setting.

                                    Microsoft notes that the older `EnableSecuritySignature` value only
                                    affects SMB1 and is ignored by SMB2 and later, so this script does not
                                    touch it [1].

                                    > **Caution:**
                                    > - Connections to third-party SMB servers that do not support signing
                                    >   fail with `STATUS_INVALID_SIGNATURE` (`0xc000a000`) [2].
                                    > - Requiring signing also turns off guest access to shares [2]. Many
                                    >   consumer network drives and router USB shares rely on guest access
                                    >   and then report error `0x80070035` [2].
                                    > - Signing costs processing time, so large transfers can be slower.
                                    > - The change needs a restart.
                                    > - Microsoft advises fixing the other side rather than removing the
                                    >   requirement [2].

                                    If you do not run this script, Windows 10 and Windows 11 Home keep
                                    accepting unsigned file-sharing traffic.

                                    [1]: https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing-overview "Overview of Server Message Block signing | Microsoft Learn"
                                    [2]: https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing "Control SMB signing behavior | Microsoft Learn"
                                call:
                                    -
                                        function: SetRegistryValue
                                        parameters:
                                            keyPath: HKLM\SYSTEM\CurrentControlSet\Services\LanManWorkstation\Parameters
                                            valueName: RequireSecuritySignature
                                            dataType: REG_DWORD
                                            data: "1"
                                            deleteOnRevert: 'true' # Absent by default; the OS default is "required" on Windows 11 24H2 Pro/Enterprise/Education
                                    -
                                        function: SetRegistryValue
                                        parameters:
                                            keyPath: HKLM\SYSTEM\CurrentControlSet\Services\LanManServer\Parameters
                                            valueName: RequireSecuritySignature
                                            dataType: REG_DWORD
                                            data: "1"
                                            deleteOnRevert: 'true' # Absent by default; the OS default is "required" on Windows 11 24H2 Pro/Enterprise/Education
                                    -
                                        function: ShowComputerRestartSuggestion
```

#### Disable NTLM authentication for outgoing SMB connections

- **Category:** Security improvements > Improve network security > Disable insecure connections > Disable insecure protocols
- **Recommendation:** not recommended (opt-in only)
- **Applies to:** Windows 11, version 24H2 or later, and Windows Server 2025 or later, all editions (the SMB client is present on every SKU). Detected at runtime, so the script is a documented no-op on Windows 10 22H2 and earlier Windows 11 builds. I deliberately used the documented cmdlet instead of the LanmanWorkstation policy value because I could not confirm the registry value name from a Microsoft source.
- **Benefit:** Makes the SMB client refuse to use NTLM for outbound connections, so an attacker cannot trick your computer into sending NTLM credential material to a server they control. This kills the whole class of coerced-authentication and pass-the-hash attacks that start with a UNC path pointing at a hostile host, and forces Kerberos instead.
- **Side effects:** Connections to SMB servers that cannot use Kerberos stop working: NAS devices, Samba servers not joined to a domain, and any share reached by IP address rather than by name. Requires Windows 11 24H2 or Windows Server 2025; the script detects the missing parameter and exits without error on earlier versions. An exception list exists but only through Group Policy, not PowerShell.
- **Vetting note:** DUPLICATE: grep BlockNTLM, SmbClientConfiguration => 0 hits; distinct from LmCompatibilityLevel=5 at windows.yaml:13551 (which still permits NTLMv2) and from proposal 3's BlockNtlmv1SSO. New. OBSOLETE/INEFFECTIVE: verified against `https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-ntlm-blocking.` Confirmed the exact cmdlet the script calls ("Set-SmbClientConfiguration -BlockNTLM $true") and the prerequisites: "Windows Server 2025 or later" / "Windows 11, version 24H2 or later" plus "An SMB server that allows using Kerberos". Confirmed the exception-list limitation the docs claim: "There isn't currently a PowerShell equivalent to the Block NTLM Server Exception List Group Policy object." I deliberately checked that the author's choice of the cmdlet over a guessed registry value was sound: it is, and it is the only documented local method besides Group Policy. UNSAFE: this is the most destructive proposal in the batch on a typical home machine. A workgroup PC has no Kerberos KDC, so most or all outbound SMB stops working, not merely 'many network drives'. That is acceptable only because `recommend` is omitted, so it enters no preset. It does not touch boot, login, updates, or a security control, and revert restores the documented default ($false). The docs' phrasing ('Connections to file servers that cannot use Kerberos stop working. This includes many network drives and Samba servers that are not joined to a directory') is softer than reality for a domain-less home network; a maintainer may want to state that bluntly, but it is a wording weakness, not a correctness or safety defect, and Microsoft does note PKU2U as an alternative so a flat 'all SMB breaks' would also be inaccurate. BROKEN CODE: compiled into windows.yaml at 36/40-space indentation under `category: Disable insecure protocols` (windows.yaml:13137). The integration test passes. Dumped the generated batch: the runtime capability probe `$command.Parameters.Keys.Contains('BlockNTLM')` is exactly the pattern the catalog's own SetMpPreference helper uses (windows.yaml:43208), so pre-24H2 systems get a clean Write-Host + Exit 0 instead of an error; `-Force` is a valid Set-SmbClientConfiguration parameter; no locale strings are parsed and no paths are involved. correctedRecommend 'none' makes the proposal's own omission explicit.
- **Sources:**
  - `https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-ntlm-blocking`
  - `https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing-overview`

```yaml
                                    -
                                        name: Disable NTLM authentication for outgoing SMB connections
                                        docs: |- # refactor-with-variables: Same • Compatibility Caution
                                            This script stops the file-sharing client from using NTLM when it
                                            connects to other computers.

                                            **NTLM** is an old authentication protocol. When your computer
                                            opens a network share, it can be tricked into sending NTLM
                                            credential material to whatever server the address points to. An
                                            attacker who receives it can crack it or pass it on to another
                                            service to act as you [1]. A single link or document that points
                                            at a hostile address is enough to start this.

                                            Windows 11, version 24H2 and Windows Server 2025 added the option
                                            to block NTLM for outgoing SMB connections, so the client only
                                            uses `Kerberos` or `PKU2U` [1]. This is separate from disabling
                                            NTLM on the whole system, so it can be applied without turning
                                            off NTLM everywhere [1].

                                            ### Technical details

                                            The script runs `Set-SmbClientConfiguration -BlockNTLM $true`,
                                            the command Microsoft documents for this setting [1]. Reverting
                                            runs the same command with `$false`, which is the documented
                                            default. On Windows versions that do not support the setting, the
                                            script reports this and exits without changing anything.

                                            > **Caution:**
                                            > - Connections to file servers that cannot use `Kerberos` stop
                                            >   working. This includes many network drives and `Samba`
                                            >   servers that are not joined to a directory [1].
                                            > - Connecting to a share by IP address uses NTLM, so those
                                            >   connections also stop working [1].
                                            > - Microsoft offers an exception list for single servers, but
                                            >   only through Group Policy, not through this command [1].

                                            If you do not run this script, the file-sharing client keeps
                                            falling back to NTLM and can be led into sending credential
                                            material to an attacker.

                                            [1]: https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-ntlm-blocking "Block NTLM connections on SMB | Microsoft Learn"
                                        call:
                                            function: RunPowerShell
                                            parameters:
                                                codeComment: Block NTLM authentication for outgoing SMB connections
                                                revertCodeComment: Allow NTLM authentication for outgoing SMB connections again
                                                code: |-
                                                    $command = Get-Command 'Set-SmbClientConfiguration' -ErrorAction SilentlyContinue
                                                    if (-Not $command) {
                                                        Write-Warning 'Skipping, the "Set-SmbClientConfiguration" command is not available on this system.'
                                                        Exit 0
                                                    }
                                                    if (-Not $command.Parameters.Keys.Contains('BlockNTLM')) {
                                                        Write-Host 'Skipping, blocking NTLM for SMB needs Windows 11, version 24H2 or later.'
                                                        Exit 0
                                                    }
                                                    try {
                                                        Set-SmbClientConfiguration -BlockNTLM $true -Force -ErrorAction Stop
                                                        Write-Host 'Successfully blocked NTLM authentication for outgoing SMB connections.'
                                                    } catch {
                                                        Write-Warning "Could not block NTLM authentication for outgoing SMB connections: $($_.Exception.Message)"
                                                    }
                                                revertCode: |-
                                                    $command = Get-Command 'Set-SmbClientConfiguration' -ErrorAction SilentlyContinue
                                                    if (-Not $command) {
                                                        Write-Warning 'Skipping, the "Set-SmbClientConfiguration" command is not available on this system.'
                                                        Exit 0
                                                    }
                                                    if (-Not $command.Parameters.Keys.Contains('BlockNTLM')) {
                                                        Write-Host 'Skipping, this system does not support blocking NTLM for SMB.'
                                                        Exit 0
                                                    }
                                                    try {
                                                        Set-SmbClientConfiguration -BlockNTLM $false -Force -ErrorAction Stop
                                                        Write-Host 'Successfully restored the default, NTLM authentication is allowed for outgoing SMB connections.'
                                                    } catch {
                                                        Write-Warning "Could not restore the default for NTLM authentication over SMB: $($_.Exception.Message)"
                                                    }
```

#### Disable WebDAV client

- **Category:** Security improvements > Improve network security > Disable non-essential network components
- **Recommendation:** `strict`
- **Applies to:** Windows 10 22H2 and Windows 11, all client editions (the service is not installed on Windows Server by default, and DisableService skips missing services). The default startup type of Manual (Trigger Start) is documented only in third-party service references, not on learn.microsoft.com; a maintainer should confirm with (Get-Service WebClient).StartType on a clean image before merging.
- **Benefit:** Disables the WebClient service, which implements WebDAV. While it runs, Windows falls back from SMB to HTTP for UNC paths such as \\host@80\share, and HTTP authentication has no signing requirement, so credential material can be relayed to other services. Disabling the service removes that fallback entirely and also removes an HTTP-based path for forced authentication (MITRE ATT&CK T1187).
- **Side effects:** WebDAV network drives stop working, and so do SharePoint or OneDrive "Open in Explorer" style flows and any application that maps an HTTP file store as a drive letter. The service is Manual (Trigger Start) by default and is normally stopped, so nothing changes for users who do not use WebDAV. Revert restores the Manual startup type.
- **Vetting note:** DUPLICATE: grep WebClient, webdav => 0 hits in windows.yaml. New. OBSOLETE/INEFFECTIVE: the service still exists and still implements the WebDAV redirector, and I found a first-party source that resolves the author's own stated uncertainty. `https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features` carries the entry: "Webclient (WebDAV) Service | The Webclient (WebDAV) service is deprecated. The Webclient service isn't started by default in Windows." (announced November 2023). That confirms the service is not Automatic and that Microsoft itself considers it disposable, much stronger than the third-party revertservice.com citation the proposal relied on. UNSAFE: no. Even if the precise default were 'Manual (Trigger Start)' rather than plain 'Manual', the revert is still correct: Set-Service -StartupType Manual restores Manual and the service's start-trigger configuration lives outside the startup type, so trigger start is preserved. Nothing here touches boot, login, updates, code signing or AV; OneDrive does not depend on WebClient. BROKEN CODE: compiled into windows.yaml at 28/32-space indentation under `category: Disable non-essential network components` (windows.yaml:14058), and the integration test passes. DisableService parameters match the declaration at windows.yaml:39650 (serviceName / defaultStartupMode with allowed value 'Manual' / ignoreMissingOnRevert). I dumped the generated code and confirmed the helper already guards the not-installed case ('Service "WebClient" could not be not found, no need to disable it'), so it is safe on Windows Server images where the redirector feature is absent. WHY correctedYaml: swaps the third-party `https://revertservice.com/11/webclient/` citation for the first-party Microsoft deprecation page, and rewords the default-startup sentence to explain why reverting to plain 'Manual' is correct. The author flagged that citation as unverifiable, and it also breaks the catalog's convention of citing non-Microsoft URLs through web.archive.org (629 archived citations vs a handful of bare ones). The call block is unchanged. recommend strict confirmed.
- **Sources:**
  - `https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/dd442659(v=ws.10`)
  - `https://attack.mitre.org/techniques/T1187/`
  - `https://revertservice.com/11/webclient/`

```yaml
                            -
                                name: Disable WebDAV client (breaks WebDAV network drives)
                                recommend: strict # Breaks WebDAV drives and "Open in Explorer" flows, otherwise unused on personal computers
                                docs: |-
                                    This script disables the WebDAV client service.

                                    The **WebClient** service adds `WebDAV` support to Windows, so a web
                                    address can be used as a network drive [1]. It is installed on all Windows
                                    client editions and starts on demand. Microsoft has deprecated this
                                    service and states that it "isn't started by default in Windows" [2].

                                    While the service runs, Windows can fall back from file sharing over SMB
                                    to `WebDAV` over HTTP. An address such as `\\host@80\share` therefore
                                    makes Windows authenticate over HTTP instead of SMB. HTTP authentication
                                    has no signing requirement, so the credential material can be forwarded to
                                    another service and used to act as you. This is the *forced
                                    authentication* technique [3].

                                    Disabling the service removes that fallback. Ordinary file sharing over
                                    SMB and normal web browsing are not affected.

                                    ### Technical details

                                    The script disables the `WebClient` service. Its default startup type on
                                    Windows client editions is *Manual (Trigger Start)*, and reverting sets it
                                    back to *Manual*. The service's start triggers are stored separately from
                                    the startup type, so they are not removed.

                                    > **Caution:**
                                    > - `WebDAV` network drives stop working.
                                    > - Features that open a document library as a folder, such as SharePoint
                                    >   "Open in Explorer", stop working [1].
                                    > - Applications that map a web address as a drive letter stop working.

                                    If you do not run this script, the service keeps starting on demand and
                                    Windows keeps its HTTP authentication fallback.

                                    [1]: https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-R2-and-2008/dd442659(v=ws.10) "WebDAV Redirector | Microsoft Learn"
                                    [2]: https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features "Deprecated features in the Windows client | Microsoft Learn"
                                    [3]: https://attack.mitre.org/techniques/T1187/ "Forced Authentication, Technique T1187 | MITRE ATT&CK"
                                call:
                                    function: DisableService
                                    parameters:
                                        serviceName: WebClient # Check: (Get-Service -Name 'WebClient').StartType
                                        defaultStartupMode: Manual # Default: Manual (Trigger Start) on Windows 10 and Windows 11 client editions
                                        ignoreMissingOnRevert: 'true'
```

### Privacy (2)

#### Disable Microsoft Office connected experiences that download online content

- **Category:** Configure programs > Disable Microsoft Office telemetry
- **Recommendation:** not recommended (opt-in only)
- **Applies to:** Microsoft 365 Apps version 1904 or later (Windows 10 22H2, Windows 11 incl. 25H2). Per user.
- **Benefit:** Stops Office from querying Microsoft's online catalogs for templates, stock images, 3D models, videos, and reference material - each request reveals what the user is working on. Documented policy, and no entry exists in the catalog.
- **Side effects:** Online template gallery, stock images, online 3D models, and PowerPoint QuickStarter become unavailable; locally installed templates still work. Opinionated enough that no recommendation level is set.
- **Vetting note:** Duplicate check: grep DownloadContentDisabled = 0 hits, office privacy policy key untouched. Verified against `https://learn.microsoft.com/en-us/microsoft-365-apps/privacy/manage-privacy-controls` registry table: "Allow the use of connected experiences in Office that download online content | DownloadContentDisabled | 1=Enabled 2=Disabled", under [HKEY_CURRENT_USER\Software\Policies\Microsoft\office\16.0\common\privacy] as "downloadcontentdisabled"=dword, matching path, value name, type and data "2". Page text supports the docs block: "These are experiences that allow you to search and download online content including templates, images, 3D models, videos, and reference materials... For example, Office templates or PowerPoint QuickStarter"; not-configured default = available (justifies deleteOnRevert); greyed-out/error behavior and no required service data. Note the page explicitly says this policy also kills Insert Online Pictures even when optional connected experiences are allowed, which the sideEffects list is consistent with. recommend is already null (none), correct for a change that removes the whole online template gallery. Insertion test: yamllint clean, application parse test passed.
- **Sources:**
  - `https://learn.microsoft.com/en-us/microsoft-365-apps/privacy/manage-privacy-controls`
  - `https://learn.microsoft.com/en-us/microsoft-365-apps/privacy/connected-experiences`

```yaml
                    -
                        name: Disable Microsoft Office connected experiences that download online content
                        docs: |-
                            These connected experiences let Office search for and download online content such as templates, images, 3D models,
                            videos, and reference material [1] [2]. Office templates and PowerPoint QuickStarter are examples [1]. Every search
                            and download tells Microsoft what the user is working on. If no policy is configured, these experiences are
                            available [1].

                            This script disables the documented *Allow the use of connected experiences in Office that download online content*
                            policy (`DownloadContentDisabled`). The affected commands are then greyed out or return an error, and no required
                            service data for them is sent to Microsoft [1].

                            The policy needs Microsoft 365 Apps version 1904 or later [1]. The value does not exist on a default installation,
                            so reverting deletes it.

                            > **Caution:**
                            > The online template gallery, stock images, online 3D models, and PowerPoint QuickStarter stop being available.
                            > Locally installed templates are not affected.

                            [1]: https://learn.microsoft.com/en-us/microsoft-365-apps/privacy/manage-privacy-controls "Use policy settings to manage privacy controls for Microsoft 365 Apps for enterprise | Microsoft Learn"
                            [2]: https://learn.microsoft.com/en-us/microsoft-365-apps/privacy/connected-experiences "Connected experiences in Office | Microsoft Learn"
                        call:
                            function: SetRegistryValue
                            parameters:
                                keyPath: HKCU\Software\Policies\Microsoft\office\16.0\common\privacy
                                valueName: downloadcontentdisabled
                                dataType: REG_DWORD
                                data: "2"
                                deleteOnRevert: 'true' # Missing by default, the policy is "not configured" on a clean Office installation
```

#### Disable phone and PC linking (breaks Phone Link)

- **Category:** Disable OS data collection
- **Recommendation:** `strict`
- **Applies to:** Windows 10 1803 / 22H2 and Windows 11 all versions including 25H2. Pro, Enterprise, Education, IoT Enterprise (Home ignores this policy key).
- **Benefit:** Turns off the OS-level phone-PC link (EnableMmx) that Phone Link, "Link to Windows", "Continue on PC", and the 2025 Cross Device Resume feature are all built on. The catalog removes the Phone Link app and blocks the phone/messaging app permissions, but has 0 hits for EnableMmx / AllowPhonePCLinking, so the OS capability itself is untouched and the app can be reinstalled.
- **Side effects:** Phone Link, "Link to Windows", "Continue on PC", and phone-based resume stop working; the PC removes itself from the linked device list of any phone and must be linked again after reverting. Requires a restart to take effect.
- **Vetting note:** Duplicate check: grep EnableMmx / AllowPhonePCLinking / Mmx = 0 hits. The catalog only removes the app (windows.yaml:32148 'Remove "Phone Link" app', Microsoft.YourPhone) and denies the phoneCall capability (windows.yaml:3363), so the OS-level link is untouched and survives app reinstall. Genuinely new. Verified against `https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-connectivity:` AllowPhonePCLinking, "Windows 10, version 1803 [10.0.17134] and later", Pro/Enterprise/Education/IoT Enterprise, Default Value 1, "0 | Don't link", Group policy mapping "Friendly Name: Phone-PC linking on this device", "Registry Key Name: Software\Policies\Microsoft\Windows\System", "Registry Value Name: EnableMmx", exactly the proposal's HKLM path, value name and data "0". The docs block's consequences are the page's own words: "the Windows device isn't allowed to be linked to Phones, will remove itself from the device list of any linked Phones, and can't participate in Continue on PC experiences"; "If you don't configure this policy setting, the default behavior depends on the Windows edition"; "Changes to this policy take effect on reboot", which is why the ShowComputerRestartSuggestion call is right, and that shared function (windows.yaml:40583) takes no parameters and is called with none. DisableCrossDeviceResume on the same page corroborates reference [3] ("continue tasks... that require linking between Phone and PC"). deleteOnRevert: 'true' restores the not-configured default, and the catalog already writes to this same shared System policy key (AllowCrossDeviceClipboard, windows.yaml:14277). Touches no update, signing or antivirus surface. recommend: strict plus the breakage in the script name and a Caution block is honest labelling, consistent with the existing strict 'Disable app access to phone calls (breaks phone calls through Phone Link)'. Insertion test: yamllint clean, application parse test passed.
- **Sources:**
  - `https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-connectivity#allowphonepclinking`
  - `https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-connectivity#disablecrossdeviceresume`
  - `https://web.archive.org/web/20240325075627/https://www.ctrl.blog/entry/microsoft-phone-link-privacy.html`

```yaml
            -
                name: Disable phone and PC linking (breaks Phone Link)
                recommend: strict
                docs: |-
                    Windows can link the PC to a phone so that reading, email, messages, and app activity continue across the two
                    devices [1]. Microsoft's Phone Link relays this personal data through Microsoft servers [2]. Newer cross-device
                    features build on the same link: Cross Device Resume needs the phone and the PC to be linked before it can
                    continue an activity on the PC [3].

                    This script disables the documented *Phone-PC linking on this device* policy (`EnableMmx`) [1]. The device can then
                    no longer enroll in phone-PC linking, it removes itself from the device list of any linked phone, and it cannot take
                    part in "Continue on PC" experiences [1]. The change takes effect after a restart [1].

                    Without the policy, the default depends on the Windows edition and users can link a phone from Settings [1]. The
                    policy applies to Windows 10, version 1803 and later, on Pro, Enterprise, Education, and IoT Enterprise editions [1].
                    The value does not exist on a default installation, so reverting deletes it.

                    > **Caution:**
                    > Phone Link, "Link to Windows", "Continue on PC", and phone-based resume stop working. A phone that was linked
                    > before must be linked again after reverting.

                    [1]: https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-connectivity#allowphonepclinking "Connectivity Policy CSP | Microsoft Learn"
                    [2]: https://web.archive.org/web/20240325075627/https://www.ctrl.blog/entry/microsoft-phone-link-privacy.html "Phone Link relays your personal data through Microsoft servers | Ctrl blog | ctrl.blog"
                    [3]: https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-connectivity#disablecrossdeviceresume "Connectivity Policy CSP | Microsoft Learn"
                call:
                    -
                        function: SetRegistryValue
                        parameters:
                            keyPath: HKLM\SOFTWARE\Policies\Microsoft\Windows\System
                            valueName: EnableMmx
                            dataType: REG_DWORD
                            data: "0"
                            deleteOnRevert: 'true' # Missing by default, the policy is "not configured" on a clean installation
                    -
                        function: ShowComputerRestartSuggestion
```

## Rejected by vetting (34)

Kept here so the same ideas are not re-proposed.

### Disable last file access time recording

- **Reason:** unverifiable
- **Detail:** DUPLICATE: `grep -i 'disablelastaccess|NtfsDisableLastAccessUpdate' windows.yaml` = 0 hits. New. But the central claims are not supported by either cited source, and I could not verify them elsewhere. I fetched both sources. `https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/fsutil-behavior` documents `disablelastaccess {1|0}` ONLY - two states. I then fetched the GitHub source the proposal cites as [2] (raw.githubusercontent.com/MicrosoftDocs/windowsserverdocs/main/.../fsutil-behavior.md) and confirmed: "The documentation mentions only values 0 and 1 for disablelastaccess. There is no reference to values 2 or 3 (System Managed)." So the four-state table in the docs block, and specifically the statement that `2` is 'the Windows default', are attributed to [1] and [2] which say no such thing. That means the revertCode `fsutil behavior set disablelastaccess 2` writes a value neither cited source documents as accepted or as the default - exactly the 'revertCode restores the wrong default' failure mode I am told to reject on, and I have no vendor doc to confirm otherwise. EFFECTIVENESS is also overstated by the very page cited. The proposal claims 'a single directory walk otherwise triggers thousands of metadata writes', but the same Remarks section states "One hour is the maximum amount of time that NTFS can defer updating Last Access Time on disk" and that in-memory values stay accurate - i.e. Windows already coalesces on-disk updates to at most one per file per hour, so the residual gain is far smaller than described. All the page commits to is the generic sentence "Disabling the Last Access Time feature improves the speed of file and directory access." The idea (privacy: last-access is a forensic artifact, consistent with the existing 'Clear prefetch folder' entry at windows.yaml:1593) is reasonable, but I cannot repair it without inventing a citation for the revert value, so it fails step 5.

### Disable application prelaunch

- **Reason:** ineffective
- **Detail:** DUPLICATE: `grep -i 'MMAgent|prelaunch' windows.yaml` = 0 hits; SysMain/memory compression are not touched anywhere either. New. The API is real - I fetched `https://learn.microsoft.com/en-us/powershell/module/mmagent/disable-mmagent` and confirmed `Disable-MMAgent [-ApplicationPreLaunch]` (alias apl, SwitchParameter) exists in the in-box MMAgent module. The code would also run: RunPowerShell exists (windows.yaml:39055) with code/revertCode/codeComment/revertCodeComment, and the multi-line if/try/catch survives the `inlinePowerShell` pipe (I read src/.../PipeDefinitions/InlinePowerShell.ts - `} catch {` on one line is inlined by mergeLinesWithBracketCodeBlocks, and `exit 0` plus "...$($_.Exception.Message)" match existing catalog usage at windows.yaml:34521 and 38403). It fails step 2. Application prelaunch is opt-in per application: only packaged/UWP apps that call the prelaunch API are ever speculatively started, and the feature's main consumer, Edge Legacy, is gone from Windows 10 22H2 and Windows 11. Neither cited page (enable-mmagent, disable-mmagent) makes any claim about CPU, RAM or disk cost, so the stated benefit - 'returns that CPU time and working set to the applications actually in use' - has no vendor support and, on a modern system with nothing opted in, no measurable effect. I could not positively confirm any effect on the claimed OS versions, and the gate is confirm-or-reject. The privacy rationale also does not hold as written: the launch-history prediction model is maintained by ApplicationLaunchPrefetching / SysMain, which this script deliberately leaves enabled (the sideEffects note even says so), so nothing stops Windows 'acting on a usage-prediction model built from your launch history' - only one consumer of it is switched off.

### Configure high performance power plan

- **Reason:** ineffective
- **Detail:** DUPLICATE: `grep -n 'setactive|8c5e7fda' windows.yaml` = 0 hits; the only powercfg use is `powercfg -h off` at windows.yaml:29934. New - but it fails step 2. The two cited sources do not support the mechanism, and one of them argues against it. I fetched `https://learn.microsoft.com/en-us/windows-hardware/customize/desktop/customize-power-slider`, which states: "The slider will appear on a device only when the Balanced power plan, or any plan that is derived from Balanced, is selected... Devices that have the High Performance, Power Saver, or any 'OEM Recommended' power plans... These users will not see the slider UX", and "After the user changes to a Balanced performance plan, there is no way for them to go back to using the High Performance plan from the UI." The proposal's primary source, 'Tips to improve PC performance in Windows', tells users to set the **power mode** to best performance - that is the slider/overlay, not the legacy plan GUID. So the script's action removes the Settings control that its own headline citation recommends. It is also the weaker of the two paths: the same page says power throttling is disengaged for all applications only in the Best Performance **slider** mode, which the legacy plan does not do. Net effect on a modern Windows 10 22H2 / Windows 11 machine is a hidden UI control and more heat, not the claimed responsiveness win - and confidence was only 'likely', with no vendor statement anywhere for 'no ramp-up latency from a parked or down-clocked core'. The revert is also wrong for most real machines: `powercfg /setactive 381b4222-...` forces Balanced, but the previously active plan is very often an OEM-recommended custom plan (Dell/Lenovo/ASUS) or Power saver, and `https://learn.microsoft.com/en-us/windows-hardware/design/device-experiences/powercfg-command-line-options` only shows the Balanced GUID in examples - it never documents 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c, which the docs block cites [2] for. Reverting therefore silently changes the machine's power configuration to something the user never had. The batch itself is fine (RunInlineCode exists, `||` with a parenthesised block is valid, startCode has no errorlevel trap so a missing plan is non-fatal), so this is not a broken-code rejection - the idea itself does not hold up.

### Disable "Recall" optional feature

- **Reason:** duplicate
- **Detail:** The catalog already does this, and does it more completely. `Disable Recall (removes the component and deletes saved snapshots)` (windows.yaml, opt-in) sets `AllowRecallEnablement=0` under `HKLM\SOFTWARE\Policies\Microsoft\Windows\WindowsAI`. `https://learn.microsoft.com/en-us/windows/client-management/manage-recall` states for that exact policy: "If you disable this policy, the Recall component will be in disabled state and the bits for Recall will be removed from the device. If snapshots were previously saved on the device, they'll be deleted when this policy is disabled." That is precisely the proposal's claimed added value ("Removes the Recall component itself", "Also deletes any snapshots that were already saved"), and the same doc restricts only the storage and app/website filtering policies to Enterprise/Education. AllowRecallEnablement is not SKU-limited, so the existing script covers unmanaged consumer Copilot+ PCs too. The existing script also already applies `DisableAIDataAnalysis=1`. Worse, the proposed code does strictly less than its own documentation: it calls the shared `DisableWindowsFeature` (windows.yaml:38334), whose generated command is `Disable-WindowsOptionalFeature -FeatureName "Recall" -Online -NoRestart` with no `-Remove` flag, yet the docs quote Microsoft's `Disable-WindowsOptionalFeature -Online -FeatureName "Recall" -Remove` and assert "takes the Recall component off the device" and "Snapshots that were already saved are deleted when Recall is turned off [1]". Neither the bits removal nor the snapshot deletion is documented for a plain feature disable; Microsoft documents both only as effects of the policy. The docs also elide the qualifier in the quoted sentence: Microsoft's text reads "If a user prefers to remove the Recall bits from their device **after an IT admin has enabled Allow Recall to be enabled**", which is the opposite of the proposal's framing that this is the consumer path. Net effect: an overlapping second script that is weaker than the one already shipping and whose docs overstate what it does.

### Remove "VBScript" capability

- **Reason:** unverifiable
- **Detail:** The capability name cannot be confirmed from vendor documentation, and the proposal's own confidence was 'likely'. I fetched all three cited sources plus the FoD reference. `https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features-resources#vbscript` says only: "VBScript will be available as a feature on demand before being retired in future Windows releases. Initially, the VBScript feature on demand will be preinstalled...", future tense, no capability name. `https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features` likewise: "In future releases of Windows, VBScript will be available as a feature on demand before its removal from the operating system" (announced October 2023). Critically, `https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/features-on-demand-non-language-fod` (the authoritative capability-name list, last updated 2026-02-20) has no VBSCRIPT entry at all, in any of its four sections; it does list WMIC (`WMIC~~~~`), Quick Assist, Notepad, Paint, etc. So neither the proposed name `VBSCRIPT~~~~` nor the claimed "🟢 Installed" default on Windows 11 ≥ 24H2 is verifiable, and the repo's own research files under docs/research/windows/ cover Appx packages only, not capabilities. Because `UninstallCapability` matches by prefix and silently no-ops when nothing matches, an incorrect name would ship a script that appears to work and never does anything. Separately, the docs understate the impact: they name installer custom actions and logon scripts, but not the in-box VBScript tools that break: most notably `slmgr.vbs` (Windows license/activation management), `winrm.vbs` and `pubprn.vbs`. Given an unverifiable target plus undisclosed breakage of activation tooling, this does not clear the bar.

### Enable Microsoft vulnerable driver blocklist (Windows)

- **Reason:** unverifiable
- **Detail:** No Microsoft source documents `HKLM\SYSTEM\CurrentControlSet\Control\CI\Config!VulnerableDriverBlocklistEnable`. Microsoft documents the blocklist only as a toggle in the Windows Security app; the registry value appears only in third-party guides.

### Disable "mDNS" protocol (Windows)

- **Reason:** unverifiable
- **Detail:** Microsoft's "mDNS in the Enterprise" post explicitly declines to name a registry value for turning mDNS off. `Dnscache\Parameters!EnableMDNS` appears only in a reader's comment, and the post says it has little effect.

### Enable Compact OS (Windows)

- **Reason:** unsafe revert
- **Detail:** `compact /compactos:never` would also decompress devices that Windows compressed by itself. `compact /compactos:query` prints localized text and its exit codes are undocumented, so the prior state cannot be recorded reliably.

### Disable Start menu tips by policy (Windows)

- **Reason:** duplicate
- **Detail:** The Start Policy CSP documents no policy for tips. "Disable Start menu suggestions" already turns off the user setting for them (`Start_IrisRecommendations`). The account notifications that this entry used to cover do have a documented policy, `DisableAccountNotifications` in the Notifications Policy CSP, and shipped as "Disable account notifications in Start menu".

### Enable Local Security Authority (LSA) protection (Windows)

- **Reason:** ineffective, unsafe revert
- **Detail:** Windows 11 24H2 audits for incompatible programs after the upgrade and then turns LSA protection on by itself (`https://learn.microsoft.com/en-us/windows/whats-new/whats-new-windows-11-version-24h2`). A Windows 11 Pro computer outside an organization had `RunAsPPL=2` and `IsPplAutoEnabled=1`. A revert that deletes `RunAsPPL` would remove the value that Windows set and turn the protection off.

### Disable WDigest credential caching (Windows)

- **Reason:** ineffective
- **Detail:** `UseLogonCredential` is off by default since Windows 8.1, so the script would only repeat the default. It does not stop an administrator-level attacker from writing `1` again.

### Disable insecure "NTLMv1" single sign-on credentials (Windows)

- **Reason:** ineffective
- **Detail:** Windows updates since October 13, 2026 block these credentials by default when `BlockNtlmv1SSO` is not set (`https://support.microsoft.com/en-us/topic/upcoming-changes-to-ntlmv1-in-windows-11-version-24h2-and-windows-server-2025-c0554217-cdbc-420f-b47c-e02b2db49b2e`).

### Remove "WMIC" capability (Windows)

- **Reason:** obsolete
- **Detail:** WMIC is no longer preinstalled since Windows 11 24H2 (`https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/features-on-demand-non-language-fod`), so new installations have nothing to remove.

### Configure Storage Sense to clear temporary files weekly (Windows)

- **Reason:** out of scope
- **Detail:** It saves disk space and has no documented privacy effect. It also deletes files on a schedule. The catalog has no "Performance improvements" category, which this and the next three entries target.

### Minimize hibernation file size (Windows)

- **Reason:** out of scope
- **Detail:** It saves disk space and has no privacy effect. The catalog already has a script that disables hibernation to avoid storing sensitive data.

### Disable automatic maintenance wake-up (Windows)

- **Reason:** out of scope
- **Detail:** It saves energy and has no privacy effect.

### Disable search indexing on battery power (Windows)

- **Reason:** out of scope
- **Detail:** It saves energy and has no privacy effect, and search results get out of date on battery power.

### Disable Safari preloading of the top search result (macOS)

- **Reason:** unverifiable
- **Detail:** `com.apple.Safari!PreloadTopHit` is not in Apple's device-management schemas, the macOS Security Compliance Project, the CIS benchmark or WebKit; only third-party dotfiles use it.

### Disable Internet Sharing (macOS)

- **Reason:** unverifiable
- **Detail:** For macOS 14, 15 and 26 the macOS Security Compliance Project and DISA document only a configuration profile (`com.apple.MCX!forceInternetSharingOff`). Editing `/Library/Preferences/SystemConfiguration/com.apple.nat` appears only in CIS guidance up to Sonoma, replaces the whole `NAT` dictionary, and is not documented to take effect immediately.

### Disable media sharing (macOS)

- **Reason:** unverifiable
- **Detail:** The CIS macOS 15 benchmark states the per-user `com.apple.amp.mediasharingd` keys were replaced by the profile-only `com.apple.applicationaccess!allowMediaSharing`.

### Disable PostgreSQL and SQLite client history (macOS, Linux)

- **Reason:** unverifiable
- **Detail:** The psql documentation describes `PSQL_HISTORY` only as an alternative file location, not as a way to turn history off. `SQLITE_HISTORY` is read in SQLite's `shell.c.in` but is not documented on `sqlite.org/cli.html`. The matching "Clear ... history" scripts shipped.

### Disable ABRT automatic crash reporting (Fedora)

- **Reason:** ineffective
- **Detail:** `AutoreportingEnabled` already defaults to `no` in `abrt.conf`; per-user reporting follows GNOME's `report-technical-problems` key, which "Disable GNOME technical problem reports" already sets; and Fedora 44 removes ABRT from Workstation.

### Disable user list on the GDM login screen (Linux)

- **Reason:** unsafe revert
- **Detail:** Fedora's gdm reads the `system-db:gdm` dconf database, but Ubuntu's gdm3 reads the ucf-managed `/etc/gdm3/greeter.dconf-defaults` instead, and `dconf update` never deletes a stale compiled database. No single approach is reliable and cleanly revertible on both.

### Disable Brave VPN (Linux)

- **Reason:** not applicable
- **Detail:** Brave VPN is only offered on Windows, macOS, Android and iOS, so the Linux policy has nothing to turn off. The script shipped for Windows and macOS.

### Harden the eBPF just-in-time compiler (Linux)

- **Reason:** low benefit
- **Detail:** `net.core.bpf_jit_harden` mostly protects against eBPF programs from users without administrator rights, which "Disable unprivileged eBPF access" already blocks. The value 2 applies to all users and slows down network and monitoring tools that use eBPF.

### Enable Safari advanced tracking and fingerprinting protection for all browsing (macOS)

- **Reason:** unverifiable
- **Detail:** No Apple source documents `com.apple.Safari!EnableEnhancedPrivacyInRegularBrowsing`; only third-party projects use it. Safari 26 covers most of the benefit by itself.

### Disable Safari ad effectiveness measurement (macOS)

- **Reason:** wrong direction
- **Detail:** The macOS Security Compliance Project requires this setting to stay on, because it lets websites measure advertisements without tracking a person across websites.

### Disable Apple Pay availability checks in Safari (macOS)

- **Reason:** unverifiable
- **Detail:** No Apple source documents the preference key.

### Configure Touch ID for administrator authentication in the terminal (macOS)

- **Reason:** out of scope
- **Detail:** A convenience setting that removes no data collection and no unwanted software. It also needs a change to `/etc/pam.d/sudo_local`, which controls how `sudo` signs in.

### Disable Firefox private attribution and Normandy (Windows, macOS, Linux)

- **Reason:** ineffective
- **Detail:** `dom.private-attribution.submission.enabled` and `app.normandy.enabled` no longer do anything in current Firefox. "Disable Firefox studies" sets the preference that works.

### Enable strict tracking protection through the Firefox category preference (macOS, Linux)

- **Reason:** unsafe revert
- **Detail:** When `browser.contentblocking.category` is `strict`, Firefox writes about 23 other preferences itself, and the revert would leave them behind.

### Set more Chrome policies for AI, ads and reporting (Windows, macOS, Linux)

- **Reason:** ineffective
- **Detail:** `GenAiDefaultSettings` works only on computers that an organization manages from the cloud. The `PrivacySandbox*` policies, `TabCompareSettings`, `HistorySearchSettings`, `TabOrganizerSettings` and `SafeBrowsingExtendedReportingEnabled` are deprecated or have no effect. `DomainReliabilityAllowed` repeats what "Disable Chrome metrics reporting" does.

### Disable Apple Intelligence with preferences or blocked hosts (macOS)

- **Reason:** unverifiable
- **Detail:** Apple supports these switches only in a configuration profile, so writing the `com.apple.applicationaccess` or `CloudSubscriptionFeatures` keys with `defaults` is not documented to work. The hosts of Private Cloud Compute also carry other traffic that Apple relays, so blocking them can break unrelated features.

### Disable KDE user feedback, Snap telemetry and GNOME Software automatic downloads (Linux)

- **Reason:** not applicable
- **Detail:** KDE user feedback is off until the user turns it on. No documented setting that turns off Snap telemetry was found. The GNOME Software switch affects updates, which these proposals do not disable.

## Needs a test on a Mac (3)

Written and reviewed, but not added, because no source shows that the change takes effect or lasts on current macOS
versions. Test each entry on macOS 26 or 27 first.

- **Disable AirPlay Receiver** - macos.yaml, hardening, `strict`. Sets `com.apple.controlcenter!AirplayRecieverEnabled`
  (Apple's spelling) to `false` for the current host. The CIS benchmarks document this command only up to macOS 14
  (`https://www.tenable.com/audits/items/CIS_Apple_macOS_14.0_Sonoma_v1.0.0_L1.audit:4c9d9a1ee1b5c8efa69ac3a52677ad57`).
  The macOS Security Compliance Project now uses a different key that works only in a configuration profile. Check that
  System Settings shows the change after signing in again.
- **Disable landmark lookups in Photos** - macos.yaml, privacy, `strict`. Sets
  `com.apple.photos.shareddefaults!IPXDefaultEnhancedVisualSearchEnabled` to `false`. The macOS Security Compliance
  Project checks this key in a configuration profile, and no source shows that it works as a normal preference. The gain
  is small: Apple says that the data is encrypted and sent through a relay
  (`https://support.apple.com/en-us/122033`).
- **Configure Chrome** - macos.yaml, privacy, `standard` and `strict`. Turns off visited page reporting, online spell
  check, and Gemini and other AI features by writing `/Library/Managed Preferences/com.google.Chrome.plist`. macOS may
  delete such a file at restart when no configuration profile backs it
  (`https://github.com/ChaoticSi1ence/SlimBrave-Neo`), so the scripts would report success and then stop working. The
  "Configure Brave" scripts for macOS write the same kind of file and need the same test. A configuration profile is the
  alternative.

## Unvetted proposals (6)

Researched but not yet checked for duplication, current validity, safety and working code.

### Browsers and third-party applications (5)

- **Minimize Chrome feature experiments** - windows.yaml, privacy, `strict`. Limits Chrome's variations (field trial) service to critical security and stability fixes only. The variations service is how Google remotely turns features on and off per client; it fetches a seed and reports which tria
- **Disable Chrome network prediction** - windows.yaml, privacy, `standard`. Stops Chrome from resolving DNS, opening TCP/TLS connections and prerendering pages for links you have not clicked. Prediction leaks intent to your DNS resolver and to third-party hosts, and it fetches content from sites
- **Minimize Chrome WebRTC private IP address exposure** - windows.yaml, privacy, not recommended (opt-in only). Stops websites from reading your local network addresses through WebRTC. Any page with JavaScript can enumerate WebRTC ICE candidates and learn your private LAN address (and, behind a VPN, sometimes your real interface),
- **Disable Edge payment method checks by websites** - windows.yaml, privacy, `standard`. Pages can silently call PaymentRequest.canMakePayment and PaymentRequest.hasEnrolledInstrument to learn whether the browser has a stored payment instrument, without ever showing a payment UI. That is both a wallet-conten
- **Disable WebRTC exposure of your private IP address in Chrome** - windows.yaml, privacy, not recommended (opt-in only). Any page with JavaScript can read the ICE candidates WebRTC gathers, which by default include the private address your router handed you. That leaks your internal network layout and gives trackers a cookie-independent id

### Windows performance (1)

- **Disable transparency effects** - windows.yaml, performance, not recommended (opt-in only). Microsoft states directly that "rendering acrylic surfaces is GPU intensive, which can increase device power consumption and shorten battery life", and documents that acrylic plus every system backdrop material falls bac
