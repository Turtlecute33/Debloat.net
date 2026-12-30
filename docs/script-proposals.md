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
  without checking it: many entries were rejected when they were vetted, including one that was
  already covered more completely by an existing script.

## Rules these proposals follow

- Nothing that disables Windows Update, code signing, Gatekeeper, SIP, FileVault or antivirus. Those
  belong to the existing, clearly-labelled "Privacy over security" section.
- Nothing that can leave a machine unbootable, unpatchable or unable to log in.
- Every entry is reversible, and the revert restores the real documented default rather than a guess.
- `recommend: standard` only where a typical user loses no functionality; `strict` where privacy is
  traded for convenience; omitted entirely for anything niche, opinionated or risky.

## Vetted proposals (0)

None at the moment. The Windows proposals were vetted again in December 2026: seven are in the catalog, and three
moved to the rejected ones below.

## Rejected by vetting (43)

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

### Configure Kernel DMA Protection to block incompatible external devices (Windows)

- **Reason:** little gain
- **Detail:** Windows already blocks these devices until somebody signs in, which covers a computer left alone. The policy
  adds only devices that are plugged in while the computer is unlocked, and it can stop docks, external graphics cards
  and their network ports. It does not list Windows Home.

### Enable attack surface reduction rules against Office and script threats (Windows)

- **Reason:** unsafe without a trial
- **Detail:** Microsoft says that these rules "require testing in Audit mode before you activate them in Block", which a script
  that runs once cannot do. The mail rule also blocks `.zip` files from webmail, and home users see no message when it
  does. In January 2023, the rule for Win32 calls in macros deleted shortcuts. The two rules against vulnerable drivers and
  WMI persistence belong to Microsoft's standard set and are in the catalog.

### Disable phone and PC linking (Windows)

- **Reason:** covered
- **Detail:** `EnableMmx` turns off Phone Link, which does nothing until you link a phone. "Remove "Phone Link" app" and the
  scripts for cross-device features cover this. The setting for "resume from phone" suggestions (`IsResumeAllowed`) is not
  documented by Microsoft.

### Minimize Chrome WebRTC IP address exposure (Windows, Linux)

- **Reason:** can weaken other protection
- **Detail:** Chrome already hides local addresses from websites, unless you allow the camera or the microphone. The policy
  overrides extensions, so it would replace the stricter setting (`disable_non_proxied_udp`) of a VPN or blocker extension
  with a weaker one.

### Turn off the telemetry of more command-line tools (Windows, macOS, Linux)

- **Reason:** few users, or not documented
- **Detail:** AWS SAM CLI, Azure Developer CLI and Stripe CLI document a variable, but few home users have them. Flutter,
  Dart and Azure PowerShell do not document theirs. Zed has no variable, only a settings file with comments.
  `DO_NOT_TRACK` is not a neutral switch: Claude Code, for example, also turns off features when it is set.

### Disable undocumented Windows tasks and services for usage data (Windows)

- **Reason:** unverifiable
- **Detail:** No Microsoft page says what the feature usage, sustainability and feedback (`SIUF`) tasks send. The "Windows
  Health and Optimized Experiences" service (`whesvc`) keeps its logs on the computer until you send feedback, according
  to Microsoft.

### Set more Edge policies (Windows)

- **Reason:** little gain
- **Detail:** HTTPS-First Mode is on by default. The clipboard suggestions, the hardware identifiers for protected video
  and the exceptions for ad providers have no documented effect on privacy. Local addresses are hidden from websites by
  default.

### Set more Microsoft Office and Copilot policies (Windows, macOS)

- **Reason:** not needed or not proven
- **Detail:** Microsoft is retiring the LinkedIn features of Office. For home users of Office for Mac, there is no documented
  switch for optional connected experiences. The policy against installing Copilot through Edge Update is documented for
  managed computers.

### Disable saved crash memory, the openSUSE installation ID and automatic printers (Linux)

- **Reason:** little gain
- **Detail:** Crash dumps of the kernel leave out the memory of programs by default. `zypper` sends the ID only to
  `download.opensuse.org`, which current versions no longer use by default. Printers that `cups-browsed` added stay in the
  list after it is stopped, and then do not work.

## Needs a test on a Mac (5)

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
  (`https://github.com/ChaoticSi1ence/SlimBrave-Neo`,
  `https://docs.netbird.io/manage/peers/mdm-deployment/macos-mdm-policy`), so the scripts would report success and then
  stop working. The "Configure Brave" scripts for macOS write the same kind of file and need the same test. For page
  preloading, search suggestions and third-party cookies, `defaults write com.google.Chrome` sets a recommended value that
  the user can change. Chromium calls this a method for tests, and Chrome then shows that it is managed. A configuration
  profile that the user installs is the alternative.
- **Disable Brave News** and **Disable Brave Talk** - macos.yaml, `strict`. `SetBravePolicy` with `BraveNewsDisabled` and
  `BraveTalkDisabled` set to `true`, as on Windows and Linux. They wait for the same restart test. `defaults write` is not
  an alternative, because Brave accepts these policies only as mandatory ones.

## Unvetted proposals (1)

Researched but not yet checked for duplication, current validity, safety and working code.

### Windows performance (1)

- **Disable transparency effects** - windows.yaml, performance, not recommended (opt-in only). Microsoft states directly that "rendering acrylic surfaces is GPU intensive, which can increase device power consumption and shorten battery life", and documents that acrylic plus every system backdrop material falls bac
