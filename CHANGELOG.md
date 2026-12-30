# Changelog

Every commit merged to `master` is built and deployed to <https://debloat.net> once the
unit and integration tests pass. Releases are tagged (`v<version>`) and published on
[GitHub Releases](https://github.com/Turtlecute33/Debloat.net/releases) to mark tested
milestones; `git log` remains the complete history of changes.

Release history up to and including `0.13.8`, the point this project forked, belongs to upstream and is
kept there: <https://github.com/undergroundwires/privacy.sexy/blob/master/CHANGELOG.md>.

## Unreleased

A third check of every script, this time against vendor documentation and on GitHub's Windows, macOS and
Linux machines. It corrects scripts and descriptions, makes the presets a little stricter, and adds scripts
for recent Windows, browser and developer tool versions. When you open a saved script, the site lists the
tweaks that were renamed, removed or moved.

If you ran an older version, check these:

- Chrome and Edge stop encrypting DNS lookups as soon as any policy is set, even if you chose a DNS
  provider in their settings. Most scripts for these browsers set policies, and both presets include some.
  The new "Enable encrypted DNS lookups in ..." scripts (Standard) turn the encryption back on. Run the
  preset again, or only these scripts. Firefox no longer turns encrypted lookups on by itself while a policy
  is set (Windows, macOS). If you want them, choose a level under DNS over HTTPS in its settings.
- "Clear Firefox crash reports" (macOS, Linux) also deleted your choice not to send crash reports. Check it
  in the Firefox settings.
- "Disable Firefox telemetry" (macOS): a revert turned off every other Firefox policy on the Mac. If you
  have policies of your own, check that Firefox still applies them.
- "Enable Firefox tracking protection in all windows" (macOS, Linux) had no effect in the Standard mode of
  Firefox. Run it again. It leaves profiles in the Strict mode, which protects more, as they are.
- "Remove `apport` package", "Remove `whoopsie` package" and the other scripts that remove an `apt` package
  (Linux): a revert did not bring back packages that `apt` removed along with it, such as `ubuntu-server`.
  Install those yourself if you need them.
- "Enable firewall to block incoming connections" (Linux) opened SSH to every address if your rule allowed
  only some. Check your `ufw` rules.
- "Clear APT package file lists" (Linux) also deleted files that protect against outdated package lists. Run
  `sudo apt update` to get them back.
- "Minimize daily quick scan frequency" (Windows, opt-in) asked Defender for one more scan per day. Run
  "Disable interval quick scans", its new name, or revert it.
- "Remove "Microsoft Copilot" app (formerly Microsoft 365 Copilot and Office)" (Windows, opt-in) only hid
  version 150 and later. If Copilot is missing from Start, revert the script, then uninstall Copilot in
  Settings.

The site:

- The search finds names with code or bold text in them. Before, the text shown on the page found nothing
  for 22 tweaks. The catalog pages no longer show backticks and asterisks in names.
- Opening a saved script lists the right changes as new. A file with a later date, or one made on the day of
  a release in November, could show none or too many.
- If a saved script applied one tweak and reverted another that are one tweak today, the preview says so.
  Before, it counted both as restored.
- The macOS page said that Gatekeeper can be turned off completely. That is not possible since macOS 15.
- The Copilot guide says which versions of the app a script can remove.

Presets:

- 17 Windows scripts, 2 macOS scripts and 2 Linux scripts are no longer in a preset, because their effect is
  not proven, the feature is gone, or they can delete data. Among them are "Disable Bing search in start
  menu", "Disable web search in search bar", "Disable text and handwriting data collection", "Disable
  Microsoft Office client telemetry", "Disable participation in Nvidia telemetry" and "Disable GNOME recent
  files history".
- "Disable personal cloud content search in taskbar" and "Disable Windows Search access to cloud files such
  as OneDrive and SharePoint" (Windows) and "Enable location icon for system services" (macOS) moved from
  Standard to Strict.

New scripts for Windows:

- Edge: the news feed on the new tab page, automatic sign-in, the first-run setup, tab groups, reading mode
  uploads, data for Windows search, page preloading and payment checks (Strict), and trending searches
  (Standard). "Enable enhanced security in Edge on unfamiliar websites" is opt-in.
- Chrome: log uploads from Google Meet (Standard), page preloading, payment checks, the default browser
  prompt and sign-in suggestions (Strict). "Minimize Chrome feature experiments" is opt-in.
- Brave: News and Talk (Strict).
- Firefox and Thunderbird: Global Privacy Control and Thunderbird telemetry (Standard), search suggestions,
  HTTPS-Only Mode, WebRTC addresses, page preloading, Thunderbird donation notices and its start page
  (Strict). Opt-in: tracking protection in all windows, and "Disable Firefox remote feature changes between
  updates".
- Windows: online fonts, automatic sign-in after restarts, remote app installation, cloud files in File
  Explorer, Windows Script Host, the WebDAV client, and two Defender rules against vulnerable drivers and WMI
  persistence (Strict). Opt-in: the Secure Boot report, the thumbnail cache, the network list on the sign-in
  screen, "Start Experiences App", required SMB signing, NTLM for SMB, and strict signature checks.
- Apps: Adobe, Zoom and Office prompts, and the AI features of Visual Studio Code (Strict). Opt-in: Office
  online content, Teams installation with Office, two OneDrive policies, GitHub Copilot in Visual Studio,
  JavaScript in Adobe Acrobat, browsing in Copilot, and type downloads in Visual Studio Code.

New scripts for more than one system:

- Windows, macOS and Linux: the usage data of GitHub CLI, Vercel, Cloudflare Wrangler, Expo, Supabase, AWS
  CDK, Cypress, Streamlit, Anaconda and PlatformIO (Standard), of Gradio (Strict) and of Claude Code
  (opt-in, because it also turns off some features).
- macOS: fastlane, Visual Studio Code and Thunderbird telemetry, and Firefox recommendations (Standard);
  Office features that analyze your content, local folders first in Office, Visual Studio Code AI features
  and Firefox page preloading (Strict). "Disable Firefox remote feature changes between updates" is opt-in.
  The Visual Studio Code scripts remove comments from `settings.json` and keep a copy of the original.
- Linux: Homebrew, Google Meet logs and Chrome surveys (Standard); GNOME donation reminders, GNOME Software
  reviews, KRunner history, Thunderbird notices, Brave News and Talk, and more Chrome and Visual Studio Code
  settings (Strict). Opt-in: KDE clipboard and document history, GNOME screen time history, the computer
  name in network requests, and `io_uring`.

Windows:

- Folder cleanups could delete files behind a link at the top of a cleaned folder. They now leave those
  alone. They also start much faster on large folders such as `Windows.old`.
- "Remove empty OneDrive folders" could delete empty subfolders of a OneDrive folder in use. It now removes a
  folder only if no file is left in it.
- An interrupted cleanup of Windows Update files, diagnostics logs or SRUM data could leave the Windows
  service stopped for later runs too.
- Reverting "Disable ad customization with Advertising ID", "Disable typing feedback" and "Disable
  participation in Visual Studio Customer Experience Improvement Program (VSCEIP)" turned data collection on
  even where it was off before. It now removes only what the script set.
- Reverting "Disable game screen recording" left recording off on Windows 11.
- These did nothing, or missed a part, and now work: "Clear Windows Update Medic Service logs", "Disable
  SmartScreen "App Install Control" feature", "Disable Accessibility Insights telemetry", "Disable automatic
  update of speech data", "Disable Microsoft Office feedback", "Disable saving of zone information in
  downloaded files" (Firefox), "Disable Edge automatic startup" (Edge 153 and later), and the scripts for the
  update tasks of Edge, Google and Dropbox.
- "Mitigate Spectre Variant 2 and Meltdown in host operating system" had no effect on PCs with an ARM
  processor.
- "Minimize CPU usage during scans" set 1 percent, which Microsoft does not support. It now sets 5.
- Removing a system app could fail if two accounts have the same user name, and the Remote Server
  Administration Tools are now removed in an order that works.
- Scripts that rename registry keys report when only some could be renamed. Scripts that turn a Windows
  feature off say when a restart is needed.
- 53 scripts have a new name, because the old one promised something else. For example, "Disable Secure Boot
  driver" never turned off Secure Boot, and "Clear Quick Access pinned items" clears the jump lists of apps.
- 10 scripts are gone. They set a value that is already the default, or could no longer do anything.
- About 200 descriptions are corrected. Many now say that a setting does not apply to Windows Home, to an
  Edge profile with a personal Microsoft account, or while Tamper Protection is on. Others warn about side
  effects that were missing, such as calls with "Disable app access to microphone".
- The Firefox scripts warn that websites can no longer connect to serial devices, and say how to allow it.

macOS:

- Reverting the two scripts for signed apps in the firewall turned the option on even if you had turned it
  off yourself. Reverting stealth mode was skipped on macOS 26 while the firewall was off.
- "Remove Apple Remote Desktop Settings" deleted a whole shared folder. It now deletes only what Apple lists.
- "Clear Homebrew cache" also removed old versions and unused packages. It now deletes only the cache.
- "Clear CUPS printer job cache" and "Clear bash history" left copies behind. They now delete these too.
- "Clear File Quarantine attribute from downloaded files" skipped apps.
- "Disable automatic crash report submission": a revert restores your earlier choice.
- Scripts say when macOS denied access to a folder. Before, several said nothing or that nothing was found.
- "Clear Firefox HTML5 cookies" is gone, because "Clear Firefox cookies" covers it.
- 6 scripts have a new name that no longer promises too much. The one for downloaded files, for example, has
  had no known effect since macOS 11.

Linux:

- Scripts started with `sh` could skip changes on Debian and Ubuntu. They now stop and tell you to use `bash`.
- Scripts that use Python could load a file such as `json.py` from the folder you started them in.
- "Remove old Snap packages" uninstalled snaps that you had turned off. It now removes only old revisions.
- New installations of Firefox (Flatpak) and Thunderbird (Snap) keep the profile in another folder, and the
  scripts did nothing there. Chrome Canary and the Snap package of Brave are covered too.
- "Clear KDE-tracked recently used items list" did not clear the list of Plasma 6.
- "Clear Azure CLI logs", "Clear KDE activity history", "Clear LibreOffice usage history", "Clear Thunderbird
  session restoration data" and others left copies behind.
- "Disable connection tests" left the second test of Firefox on.
- The GNOME scripts for recent files and removable media also cover Cinnamon, the desktop of Linux Mint.
- Two scripts for Visual Studio Code have a new name. One only hides recommendations, and the other still
  contacts npm if it is installed.

macOS and Linux:

- If Firefox or Thunderbird was open during a revert, the revert could be undone and not repeated. It now
  keeps the original values, so you can close the application and revert again.
- "Disable AI features in Firefox" also turns off Smart Window, generated widgets and speech recognition.
- The last line no longer says that your system is hardened, because it also appeared after a failure.

Project:

- New checks run the scripts on macOS 15 and 26, on Ubuntu and in Debian, Fedora, Arch Linux and openSUSE
  containers. Another check applies and reverts whole presets on Windows and tests networking, Windows
  Update, Defender, Microsoft Store, search, sign-in and Edge.
- The Docker image has the pages that the footer links to. Before, they answered 404.
- `npm run install-deps` fails if a signal ends npm. Before, it reported success.

## 0.19.1 (2026-12-26)

Corrections from a second check of 0.19.0. No script changed its name or its preset. Each script fix was
checked on GitHub's Windows, macOS and Linux machines, except the one for Apple content caching, because a
virtual machine cannot turn content caching on.

If you ran one of these with an older version:

- "Disable Brave ..." scripts (macOS): if a revert printed "Failed to restore Brave policy", download the
  revert script again and run it.
- "Remove "Internet Explorer 11" capability" (Windows, opt-in): Internet Explorer mode in Edge does not
  work without it, and current Windows 11 may refuse to add it back. The script now warns about this.

The site:

- Long descriptions of tweaks fit in the window. Before, the first or last lines could be cut off.
- When you open a saved script while something is selected, the "Restore selection" button shows its text.
  Before, it showed only a check mark.
- A script that you saved with v0.19.0 on 25 December no longer lists the changes of v0.19.0 as new.
- The preview of a saved script also lists and counts a tweak that was merged into another one, such as
  "Disable Visual Studio Code crash reporting".
- A saved macOS or Linux script opens for the right system, also when all its tweaks exist on both.
- Corrected statements: this fork did not add the Recall and Edge Copilot scripts, because the original
  project already had them. "Strict" turns off fingerprint and face sign-in; PIN and password still work.
  Most scripts, not all, have notes and sources. The commands of every script are visible.

Windows:

- Scripts for scheduled tasks no longer report a failure when Windows changed the task but answered with an
  error. This was the case for "SdbinstMergeDbTask" and "StartOobeAppsScanAfterUpdate".
- Reverting the two "Maximize ... update duration" scripts restores the defaults that Microsoft documents: 2
  days for feature updates and 1 day for quality updates. Before, it set 7.
- Reverting "Disable legacy WCM policy calls" and "Enable camera on/off OSD notifications" sets the value to
  0, as current Windows has it. Before, it deleted the value.
- "Disable Defender" and "Disable Tamper Protection" say that Windows 11 refuses many of these changes while
  Tamper Protection is on, and where to turn it off.
- "Remove Edge user associations" says that Windows 11 25H2 keeps Edge as the default app for PDF files, and
  where to change it.
- The scripts that remove Windows components warn that adding a component back can take a long time and can
  fail.

macOS:

- Reverting the first Brave policy that a script had set always failed, and the policy stayed. It works now.
- Turning off printer sharing, printing from external addresses or remote printer administration also turned
  off the other two if they were on, and reverting did not bring them all back. Each script now changes only
  its own setting.
- Reverting "Allow apps from anywhere" did nothing if you had not chosen the "Anywhere" option in System
  Settings yet. It now withdraws the request, checks whether Gatekeeper is on, and tells you if macOS still
  offers the option.
- "Disable Apple content caching" did nothing on a second run, even if content caching had been turned on in
  the meantime. It now turns it off.
- If a script failed to change a setting on a second run, it deleted the original value that the first run
  had saved. The value is now kept, so you can still revert.
- "Disable guest account login" and "Disable guest file sharing over SMB" say that reverting changes nothing
  if you ran them with a version before 0.19.0, and how to turn guest access on again.

macOS and Linux:

- Reverting several Firefox, Thunderbird or environment variable settings could leave an empty `user.js` or
  shell profile behind. These files are now removed. For shell profiles, this applies to settings that you
  add with this version.

Project:

- The Markdown and Python checks cover all files. The Visual Studio Code setup check fails when no extension
  can be installed. The dependency check says when npm's audit service did not answer.
- The development packages are updated.
- The notes of 0.19.0 and 0.18.1 are corrected. The revert problem with on/off settings on macOS affected 19
  scripts, not 23.

## 0.19.0 (2026-12-25)

A full review of every script, the site and the build. Each of the 1,291 scripts was checked against
current Windows, macOS and Linux and against the rule for its preset. Scripts that no longer do anything
are gone, and the presets are stricter about what they may cost you.

What the presets mean now:

- **Standard** holds scripts that a typical home user does not notice. **Strict** holds scripts that cost
  some convenience or compatibility. Scripts that are made to delete data, and scripts that remove a
  component, weaken security or have no proven effect, are opt-in: you select them yourself.
- No preset deletes your files, browser data or restore points, or uninstalls an app or OneDrive.
- Two "Strict" scripts that stop app tracking on Windows also clear the app suggestions in the Run dialog
  and the File Explorer address bar.

If you ran an older version, check these:

- "Block Spotify Live Tile hosts" and "Block OneNote Live Tile hosts" break Spotify and OneNote add-ins.
  Revert them if you use either. They now have names that say so.
- "Block remote configuration sync hosts" was in "Strict". It can keep Windows from offering feature
  updates, so consider reverting it.
- "Disable insecure renegotiation" also turned off secure TLS renegotiation, which a user reported broke
  Intune synchronization. Run the script again, or revert it, to repair this.
- "Remove OneDrive" was in "Strict". If you miss files that were only in the cloud, revert the OneDrive
  scripts.
- "Disable guest file sharing over SMB" and "Disable guest account login" (macOS) did not record whether
  guest access was on, so a revert now changes nothing for you. If you want guest access back, turn it on
  yourself in System Settings > Users & Groups > Guest User.

New scripts (42 for Windows, 13 for macOS, 28 for Linux):

- **AI features.** Windows: Notepad, the text and image models of Windows, Gemini, AI search and other AI
  tools in Chrome, on-device AI models in Chrome and Edge, Copilot browsing actions in Edge, and the AI
  features of Firefox and Office. Linux: the AI features and on-device models of Chrome, and the AI
  features of Firefox. macOS: the AI features of Firefox. All of them are in "Strict", because you lose the
  feature. The AI agent in Windows Settings and the AI agent connectors are opt-in.
- **Browsers.** Turn off Chrome's visited page reporting and online spell check, Edge's search and page
  telemetry and its "default browser" prompts, sponsored content in Firefox, Firefox studies and more. In
  "Strict": search suggestions, third-party cookies, and HTTPS-Only Mode in Firefox (macOS and Linux).
- **Windows.** Turn off app installation and usage tracing, extra diagnostic logs and crash dumps, and the
  diagnostic data of Microsoft 365 Apps. In "Strict": Office features that send your content to Microsoft,
  account notifications in the Start menu, cross-device experiences, app access to on-screen text, and
  remote connections to the Print Spooler. Opt-in: removal of the Copilot, Teams, Clipchamp, Bing Search,
  Power Automate, Quick Assist, Dev Home and Widgets Platform Runtime apps.
- **macOS.** Stop sharing searches and Voice Control recordings with Apple, and show when system services
  use your location. In "Strict": protect what you type in Terminal from other apps (text expanders stop
  working in it). Opt-in: clear the local Time Machine snapshots.
- **Linux.** Stop Flatpak from sending your distribution and version to app repositories, stop Fedora from
  counting your computer, stop Ubuntu Pro news in APT, reject ICMP redirects, and block drivers of rarely
  used network protocols. In "Strict": do not save the memory of crashed programs. Opt-in: keep system logs
  for one month only, and turn off multicast name lookups, Avahi, and file indexing in GNOME and KDE.

The site:

- **Open a saved script.** "Open saved script" reads a `.bat` or `.sh` file that you downloaded earlier and
  gives you its selection back. A preview first shows what changed since then: renamed, removed and new
  scripts, and scripts that left a preset. The file is only read in your browser (#10).
- **Four guides:** how to debloat Windows 11, how to turn off its telemetry, how to disable Recall and
  Copilot, and which preinstalled apps are safe to remove. Their lists come from the scripts, so they stay
  up to date.
- The site opens on the first category that has a tweak in "Standard" (on Windows, "Disable OS data
  collection") instead of "Privacy cleanup", which deletes data and is in no preset.
- Dragging the line between the script list and the generated script follows the pointer again. Before,
  most of a slow, steady drag was lost. The handle now also works for screen readers and with Home and End.
- A preset is no longer shown as chosen when an extra script is set to "Revert".
- "Copy" shows "Copied", and says so when the browser refuses. If a download cannot be started, the site
  shows an error instead of the run steps.
- Search finds scripts when the words are in another order, such as "onedrive remove". Spaces around the
  words are ignored.
- A link can open the site with a search, for example `/?os=windows&search=recall`. A link can never select
  a script or a preset.
- The preset tooltips no longer promise a cleanup that no preset does.
- The Windows run steps explain Smart App Control and Administrator protection.
- The analytics no longer receive the query string or the hash of the page address.
- The page on privacy.sexy alternatives compares seven tools in a table, checked in December 2026. It
  corrects false statements about Win11Debloat, O&O ShutUp10, WinUtil and WinScript.
- An unknown address shows a page with links instead of GitHub's error page. Every section of the Windows,
  macOS and Linux lists has its own link. Without JavaScript, the home page shows its notice again.
- New titles and descriptions, a sitemap with true dates, and proper icons for phones. The hidden
  question-and-answer data for search engines is gone.
- Vue, markdown-it, the code editor and Floating UI are updated. So are the build and test tools: `npm
  audit` reports no high or critical advisory any more (55 advisories before, 21 low or moderate ones now).

Windows, presets:

- Now opt-in: "Disable Recall" (deletes saved snapshots), "Request removal of the Microsoft Copilot app",
  "Clear recently opened document history upon exit", "Disable Application Compatibility Engine" (can break
  older apps and games), all "Remove OneDrive" scripts, "Disable receipt of Windows preview builds" (stops
  Windows Insider updates), "Block remote configuration sync hosts", the NVIDIA driver and component
  scripts, "Disable Edge Family Safety settings", and scripts that only work on managed computers or do
  nothing on Windows 11, such as "Disable Live Tiles push notifications" and "Disable recent apps".
- From "Standard" to "Strict", because people notice them: settings synchronization (Windows Backup no
  longer saves your settings), blocking telemetry hosts (can stop Office from saving to the cloud), app
  access to documents, videos, music and screen capture, cloud-based speech recognition (voice typing
  stops), app usage tracking (hides your most used apps), AutoPlay, the Program Compatibility Assistant,
  blocking error reporting hosts (Defender may report it), game recording, the Activity Feed, clipboard
  history, Windows Connect Now, lock screen notifications, and Edge payment data and experimentation.
- New in "Standard": "Disable sync provider notifications", which turns off suggestions in File Explorer.
- 51 scripts have a new name that says what they break or what they really do. "Disable Visual Studio Code
  crash reporting" is now part of "Disable Visual Studio Code telemetry".

Windows, fixes:

- Scripts warn when they run under a different account than the one you are signed in to, for example with
  Administrator protection or the password of another administrator. Per-user settings then change the
  other account. The script continues after 30 seconds or a key press.
- "Delete Firefox browsing history, bookmarks, and download history" (also on Linux) deletes the bookmark
  backups too. Firefox restored the bookmarks from them.
- "Empty trash (Recycle Bin)" also removes the records with the name, path and deletion time of each file.
- The .NET CLI and PowerShell telemetry scripts work for all users, and reverting them removes the setting.
  An earlier revert could leave a value behind that kept telemetry on.
- "Disable web results in Windows Search" turns off the switch that Windows 11 got in August 2026.
- "Disable OneDrive usage" and the scripts that uninstall OneDrive or delete its program are skipped while
  OneDrive backs up your Desktop, Documents or Pictures, and notice a OneDrive folder that you moved.
  "Remove OneDrive from startup" covers the startup task of newer versions.
- "Set NTP (time) server to `pool.ntp.org`" no longer changes a computer that is joined to a domain.
- "Mitigate Spectre Variant 2 and Meltdown in host operating system" keeps settings for other processor
  flaws that share the same registry value.
- The Visual Studio Code and WinGet scripts copy a settings file with comments to a new `.bak` file each
  time the comments are lost. Before, only the first copy was made.
- The Dropbox, Visual Studio, Visual Studio Code, Adobe, Steam, Listary, setup log, system temp and SRUM
  scripts cover what current versions use.
- "Disable Defender Antivirus telemetry" and "Disable SmartScreen web content checking for Store apps" use
  the names that Windows accepts. One step of each did nothing before.
- 35 scripts are removed because the app, task or setting does not exist on supported Windows versions, or
  because another script already does the same. Examples are Safari for Windows, the Chrome Software
  Reporter Tool, seven scheduled tasks and six system apps.
- Corrected docs. For example, scripts that rename Defender files do not turn Defender off on an up-to-date
  computer, classic Outlook in Microsoft 365 is supported until at least 2035, and blocking hosts can make
  Microsoft Defender report the hosts file.

macOS:

- "Disable incoming SSH and SFTP remote logins" is opt-in, because it can make a Mac without a monitor
  unreachable. Its revert now checks that Remote Login is really on again.
- "Disable Siri voice feedback", "Disable AirDrop file sharing", Firefox anti-fingerprinting and
  the two First-Party Isolation scripts are opt-in, and so is "Disable Spotlight lookup suggestions", which
  has no proven effect on macOS 15 and later. Safari suggestions, printer sharing and Firefox tracking
  protection (embedded posts can need a click) move to "Strict".
- "Disable guest account login" turns the guest account on again when you revert it, if it was on before.
- "Disable guest file sharing over SMB" records whether guest access was on. Before, a revert always opened
  the shared folders to guests.
- "Clear Google Drive cache" deletes nothing while Google Drive runs, because changes that are not uploaded
  yet would be lost.
- "Remove Google Software Update service" works with the current GoogleUpdater, and warns that Chrome then
  gets no security updates.
- The Firefox scripts also change profiles made with the new Firefox profile manager (also on Linux). They
  skipped those without a message.
- The Safari history, icon and preview scripts, "Disable Handoff and Continuity" and "Disable remote Apple
  events" cover what current macOS versions use. Cleanups say when macOS denies access to a folder.
- "Disable Gatekeeper" is now "Allow apps from anywhere (weakens Gatekeeper)", because that is all the
  command does since macOS 15.
- Reverting works when an on/off setting already had a value before the script ran. This affected
  19 scripts, for example "Disable AirDrop file sharing" and several for Siri and Safari. If a revert
  failed for you, run it again.
- Five scripts are removed because current macOS ignores them: firewall logging, guest sharing over AFP,
  telnet, and the two screen lock scripts. Set the lock in System Settings > Lock Screen.

Linux:

- The Visual Studio Code scripts work when `settings.json` has comments. They copy the original to a `.bak`
  file in the same folder first, because the comments are lost.
- "Disable collection of technical and interaction data in Firefox" also turns off the daily usage ping.
- The Thunderbird scripts cover the new Flatpak packages.
- "Disable participation in metrics reporting in Ubuntu" runs as your user, repairs a folder that earlier
  versions left owned by root, and deletes a report that is still waiting to be sent. Reverting it no
  longer sends a report to Canonical unless you had agreed to that before.
- "Remove old Snap packages" works on systems that are not in English.
- "Disable Visual Studio Code Cloud Changes (Edit Sessions)" writes the settings that the program reads
  now, and "Disable automatic Visual Studio Code extension updates" can be reverted again.
- "Disable GNOME location services" moves to "Strict", because the automatic time zone stops working, and
  so does Firefox tracking protection, because embedded posts can need a click. Firefox
  anti-fingerprinting and the two First-Party Isolation scripts are opt-in. "Disable PowerShell Core
  telemetry" is now in "Standard".
- Seven Firefox scripts without any effect on privacy are removed. If you ran them, the lines they left in
  `user.js` are harmless.
- "Disable synchronization of Visual Studio Code keybindings" is removed: it did not stop the sync, but
  made all your systems share one set of keyboard shortcuts. If you ran it, delete
  `settingsSync.keybindingsPerPlatform` from the `settings.json` of Visual Studio Code.

Project:

- Every Windows script was applied twice and reverted twice on GitHub's test machines, with Windows 11 25H2
  (Arm) and Windows Server 2025 (x64). On Windows Server, eight optional Windows features did not finish
  reinstalling within the ten minutes each step got. The macOS and Linux scripts changed in this version
  were tested in the same way on macOS and Ubuntu.
- The live site is built and deployed with GitHub's actions pinned to exact commits. Dependabot proposes
  updates every month, and the weekly audit also covers the build tools.
- `docs/script-proposals.md` is up to date: what shipped is gone from the list, and each rejected idea has
  a reason.
- The automatic checks should no longer fail for reasons outside the project. The weekly link check fails
  only for pages that are gone, and lists sites that are down or refuse it. No push waits for a
  macOS machine any more, because GitHub often has none. The tests and the build still run on macOS every
  week, and a job without a machine starts again by itself. Failed downloads are tried again.
- A browser test that failed at random is fixed. It also could not notice when the page jumps while it
  loads, and now it does.
- The build, the deploy and the Docker image use Node 26. Node 22 gets no updates after April 2027.

Live since November, but not in an earlier release:

- "Disable telemetry collector and sender process (`CompatTelRunner.exe`)" and "Disable device and
  configuration data collection tool" left the presets. Windows Update needs their results before it offers
  a feature update.
- A quick second click counts: unchecking right after checking, or a second preset.
- Tooltips stay open while the pointer or the keyboard focus is inside. Selection circles show in the
  contrast themes of Windows. Screen readers hear whether a search has matches, and `/` no longer leaves an
  open dialog.
- Closing a dialog no longer moves the page later on, and its text no longer runs under the close button on
  small screens.
- The README, SECURITY.md and `llms.txt` list what the analytics page view sends. The "All" tooltip says
  that it also selects tweaks that weaken security.

## 0.18.3 (2026-11-18)

A security and accuracy review of the site and of every script. An outside review listed 269
possible problems. Each one was checked against the code: about two thirds were real, almost all of
them minor, and the fixes are below. The changed scripts were applied twice and reverted twice on
GitHub's Windows, macOS and Linux runners.

The site:

- Script names and docs can no longer contain working HTML. Only the small reference numbers stay
  HTML; any other tag shows as plain text. None of the current scripts used HTML, so nothing looks
  different.
- The analytics script is pinned to a hash. If the file on the analytics server changes, the browser
  does not run it.
- The run steps no longer say that the scripts are "verified to be safe". The "Standard" preset no
  longer promises that every app keeps working, because some of its scripts note side effects.
  SECURITY.md no longer says that the Content Security Policy stops cross-site scripting. The macOS
  steps no longer suggest double-clicking the `.sh` file, which usually opens it in a text editor.
- Keyboard and screen reader use: the run instructions dialog takes the focus and keeps it until it
  closes, and it has a name. The info icons in the run steps can be reached with Tab. Each "Revert"
  switch is named after its script, and the copy and close buttons have names.
- A broken link in a script's docs no longer stops the docs from showing.

Windows:

- Reverting "Disable firewall via command-line utility" now turns the firewall back on. Before, it
  left the firewall off when the firewall service was not running yet, which is the usual case right
  after the service scripts are reverted.
- Folder cleanups refuse an empty path. If `%TEMP%` was not defined, "Clear temporary user folder"
  would have cleared the root of the drive.
- "Clear Opera history (user profiles, settings, and data)" now also clears current Opera. It only
  knew the folders of the Opera versions from before 2013.
- The Visual Studio Code scripts now also work on a fresh installation that has no `settings.json`
  yet.
- "Clear event logs in Event Viewer application" no longer fails for every log when the script is
  started with an argument.
- Reverting a script for a service that does not exist on the computer no longer reports a failure.
  This affects the Visual Studio, NVIDIA and Defender DLP services and the Edge update services.
- "Disable Update Compliance processing of diagnostics data" and "Disable commercial usage of
  collected data" leave "Standard". Microsoft deprecated both policies, and they only work on
  Windows 10 version 1809.
- Many docs said something the script or Windows does not do, and are corrected. Some examples:
  - Disabling Adobe updates was said to reduce exposure to vulnerabilities, but it leaves them
    unpatched.
  - Manual updates do not always work while an update service is disabled.
  - "Maximize update pause duration" pauses updates until 17 January 2963.
  - On Home and Pro, Windows still sends required diagnostic data.
  - Some of the Exploit Guard protections are off by default.
- Two scripts are renamed for what they do: "Disable hibernation to avoid sensitive data storage"
  (it also turns off Fast Startup, so startup is slower, not faster) and "Disable Visual Studio Code
  automatic extension update checks".

macOS:

- "Clear Firefox passwords" also deletes `logins-backup.json`. Firefox restored the passwords from
  that file.
- "Disable incoming SSH and SFTP remote logins" (Standard) now checks that Remote Login is really
  off. macOS refuses the change when the terminal app has no Full Disk Access, and the script now
  says so and does not report success.
- Run from a root shell with Homebrew bash, the cleanups acted on root's home folder instead of
  yours. The script now starts again once, so `~` is your home folder.
- The script ends with exit code 0 when it runs without a terminal, for example from a management
  tool.
- Reverting "Disable the insecure TFTP service" no longer turns TFTP on. macOS ships it off.
- "Clear iOS simulators" now clears your simulators. It ran as root and cleared root's empty set.
- The Safari cache and iOS backup cleanups show the error when Full Disk Access is missing, instead
  of doing nothing and reporting success.
- "Clear "All" permissions" now warns that it also removes Full Disk Access, Accessibility and
  Screen Recording permissions.

Linux:

- "Clear system logs" no longer deletes the journal files that journald has open. Before, journald
  wrote new messages into the deleted files, and you could not read them until it restarted. It
  now uses `journalctl --rotate` and then vacuums the old files.
- The script stops at once when `sudo` is not installed, also when it runs as root. Before, about
  170 commands failed one by one, and the script still reported that it had hardened the system.
- Cleanups in your home folder now delete files as you, not as root. A folder that was replaced
  with a link to a system folder could make root delete files outside your home folder.
- The Azure CLI cleanups run `az` as you. As root, `az` left files in `~/.azure` that your own
  `az` could not change.
- The Visual Studio Code scripts also work on a fresh installation that has no `settings.json` yet.
- "Disable Ubuntu MOTD News requests" and "Use a stable Wi-Fi MAC address per network" apply again
  when you run them again. Before, they stopped once the state of the first run was recorded.
- Reverting a kernel setting no longer lowers a value that was made stricter after the script ran.
  Reverting a GNOME setting keeps the recorded state if the old value could not be set back.
- Three scripts that did nothing are removed: "Disable crash report submissions", because whoopsie
  has not read that setting for years, and two Visual Studio Code sync scripts: Visual Studio Code
  does not read their `["*"]` value as "everything", so it ignored nothing.
- Browser cleanups also delete the files that SQLite keeps next to a database, which can hold the
  newest entries. The crash report cleanup also clears Apport's core dumps. This also applies to
  Firefox on Windows and macOS.
- Docs: GNOME ships both of its privacy report settings turned off. "Clear LibreOffice usage
  history" resets every LibreOffice setting. Reverting the Ubuntu Report opt-out sends a report
  at once. "Empty trash" does not empty the trash folders on other drives. The WebRTC docs now say
  what the preference does.

All systems:

- The site refuses a script name that contains a line break. The second line would have run as a
  command.

## 0.18.2 (2026-11-11)

One fix, found by running the "Strict" preset of 0.18.1 on an Italian Windows 11 Pro (x64): 295
scripts, of which this one printed an error.

- "Set NTP (time) server to `pool.ntp.org`" no longer prints "The Windows Time service is not
  started" on a Windows that is not in English. It decided whether to stop the service by looking
  for a word that Windows translates, so it tried to stop a service that was not running. The time
  server was set correctly either way.

## 0.18.1 (2026-11-10)

A review and test of the Windows scripts. Every one of them was applied twice and reverted twice on
real machines, Windows 11 25H2 (Arm) and Windows Server 2025 (x64), while the registry keys it names,
every service, every scheduled task and the hosts file were recorded before and after. The collection was
also read line by line against Windows' own policy definitions and the vendors' documentation. The
fixes below are what that turned up.

Protecting your files and system:

- Cleaning a folder no longer deletes what a junction or symbolic link inside it points to. A link in
  the temporary folder that pointed at a folder elsewhere, as build tools leave them, had that folder
  emptied by "Clear temporary user folder" and the other folder cleanups.
- "Clear previous Windows installations" no longer takes ownership through the junctions that
  `Windows.old` keeps to the live `C:\Users` and `C:\ProgramData`.
- Reverting a script that renamed a Windows system file no longer overwrites the file when Windows
  Update has put it back in the meantime. The older copy used to replace the current one.
- The hosts file is edited byte for byte. Reverting a "Block ... hosts" script used to put a byte
  order mark in front of the first line and replaced accented characters in your own comments. On
  Windows 11 some entries were also dropped while Windows still had the file open; the scripts now
  wait and retry.
- OneDrive is not uninstalled while it backs up your Desktop, Documents or Pictures. Files that
  OneDrive keeps only in the cloud would have stopped opening.

Presets:

- "Standard" no longer turns location off. Since Windows 11 24H2 that stops apps, and
  `netsh wlan`, from listing Wi-Fi networks. "Disable app access to location", "Disable location"
  and "Disable device sensors" (which breaks screen auto-rotation) are now in "Strict", with what
  they break in their names. "Disable Application Compatibility Engine" and "Disable telemetry
  collector and sender process" moved to "Strict" as well.
- "Disable text and handwriting data collection" no longer locks online speech recognition, which
  broke voice typing. The lock is its own "Strict" script, "Disable online speech recognition by
  policy". If dictation stopped working after an earlier version, reverting that script restores it.
- "Remove OneSync capability" is no longer part of "Strict": presets do not remove components.
- Ten scripts that do nothing on current software are gone: seven for Edge and Chrome policies that
  the browsers have removed, "Disable iFilters and protocol handlers", "Disable Edge sign-in prompt
  on new tab page" and "Disable outdated non-administrator access to Defender threat history".
  "Disable Edge Bing ads" stays, named for what it is: it only applies to school accounts.

Scripts that did not work:

- "Remove Widgets from taskbar": Windows 11 refuses the setting it used ("Access is denied"). It now
  sets the default of the Allow widgets policy.
- "Minimize DISM Reset Base update data" and "Disable Windows Defender boot logging" failed with
  "Access is denied" on every machine tested. They now run as TrustedInstaller, which those keys
  require. The second still needs Tamper Protection to be off.
- Reverting "Remove Edge through official installer" never finished: the installer was started with
  its arguments in an order it rejects. Edge is now reinstalled.
- Reverting "Disable Secure Boot driver" printed "Reverted" and left the driver disabled.
- "Clear credentials in Windows Credential Manager" deleted nothing on a Windows that is not in
  English.
- "Disable Windows Update driver search" wrote the value for "search if needed" instead of "never".
  "Disable insecure SMBv1 protocol" wrote a value name the server does not read. "Disable Windows
  Remote Assistance feature" wrote one policy under a wrong name. "Disable Start menu suggestions"
  did the same for the Windows 11 setting.
- "Disable Windows Tips" only wrote a policy that Home and Pro editions ignore. It now also turns
  off the user's own setting.
- The VS Code and WinGet scripts failed on a settings file with comments, which is what WinGet
  creates and what most VS Code users have. They now read such files and keep a copy of the
  original next to it, because a rewritten file cannot keep the comments.
- Cleanup scripts pointed at folders that do not exist: Internet Explorer DOMStore, .NET usage logs,
  the Java cache, and Outlook signatures, stationery and templates. "Clear all Firefox user
  information and preferences" left Firefox unable to start.
- Files with brackets in their names, such as `report[1].txt`, were reported as deleted and left in
  place. Registry keys with a default value were not cleared.
- Google's current updater, Microsoft's renamed compatibility task, the per-machine OneDrive update
  task and the policy that hides the new Outlook toggle are now covered.

Reverting:

- Several reverts restored the wrong state: the passive connectivity poll period, the Automatic
  Updates policies, driver updates in quality updates, the update pause flag, Defender's cloud
  block level on Windows 10, and the folders under "This PC" on Windows 11 24H2 and later.
- Reverting a shortcut removal no longer creates shortcuts to a program that is not installed.
- Reverting a disabled Windows feature also enables the features it depends on, and no longer
  reports a feature that is already enabled as a failure.
- Reverting the Windows Global Device ID block removes the hosts entries even when the firewall
  rules cannot be removed, for example with the Windows Firewall service disabled. It used to leave
  Microsoft sign-in blocked.

Everywhere:

- A script started by a 32-bit program restarts in the 64-bit command processor. It used to write
  machine-wide settings to the 32-bit part of the registry and report success.
- A profile folder with an apostrophe in its name (`D'Angelo`) no longer breaks the folder cleanups
  and every command that runs as TrustedInstaller.
- The Defender scripts now say when Tamper Protection ignored a setting, instead of "Successfully
  set".
- Per-user services are handled for every signed-in user, not only when one user is signed in.
- The update pause scripts write their start dates in the Gregorian calendar and in UTC on every
  regional setting.
- Generated scripts are about 6% smaller, and the longest command line is 800 characters below the
  limit of the command processor instead of 15.

Known limitations:

- Reverting a disabled service, scheduled task or app permission restores the Windows default, not
  the state from before the script ran.
- While Tamper Protection is on, Windows refuses many of the opt-in "Disable Defender" scripts. They
  report the refusal.
- Windows 11 25H2 does not let "Remove Edge user associations" remove Edge as the default app for PDF files.
  The script reports a failure for `.pdf`. Choose another app for PDF files in Settings.
- Reinstalling a removed Windows capability depends on Windows Update. It can take a long time and it
  can fail. Windows 11 25H2 did not add "Internet Explorer 11" back.
- Some opt-in scripts that disable Windows Security components rename the files in `System32` only.
  Current Windows 11 builds keep further copies in a versioned `SecurityHealth` folder.

Repository:

- `checks.windows-scripts` is a new on-demand workflow that runs every Windows script on GitHub's
  Windows 11 and Windows Server 2025 runners and uploads what each one printed and changed. See
  [docs/tests.md](docs/tests.md#windows-script-check).

## 0.18.0 (2026-11-10)

A flatter, quieter interface, and a round of fixes to the Linux scripts. Every Linux script was run
twice and reverted twice in a sandbox built from an Omarchy (Arch Linux) installation, with real `sudo`
and `systemd`; the fixes below are what that turned up.

Interface:

- Panels are flat, with a single hairline edge instead of a glossy rim and large shadows. Only tooltips
  and the dialog, which float over the page, cast a shadow. Buttons, checkboxes and the pickers lose
  their gradients and glows, and the dark appearance is a dark grey instead of near black.
- A script's documentation button and apply/revert switch appear when you point at the row or focus it,
  so a long list reads as titles. The switch stays visible once the script is selected, and touch
  screens always show both.
- Text is one step larger: 15px body text, up from 14px.
- The slogan is now "Debloat is sexy". It opens every generated script and leads the footer.

Linux scripts:

- Brave policies now apply on Arch Linux and to Brave Origin. The six "Configure Brave" scripts looked
  for the `brave-browser` command, which the Arch packages name `brave`, so they reported that Brave was
  not installed. The Brave cleanup scripts also clean Brave Origin's profile and cache folders.
- "Remove orphaned Flatpak runtimes" cleans the system-wide installation as root and your own
  installation as you. It used to run both as root and left files in your home folder that you could
  no longer change.
- GNOME settings are read back after they are set. Without a desktop session, for example over SSH,
  `gsettings` reports success but saves nothing, and the scripts repeated that success.
- Reverting a "Remove ... package" script reinstalls the package only if the script removed it. It used
  to install the package on any system that lacked it, so reverting "Remove `pkgstats` package" installed
  a usage statistics tool where there had never been one. If you removed a package with an earlier
  version, the revert now prints the command to install it yourself.
- Environment variables are written to `/etc/environment` as complete lines. The last one had no line
  ending, so the next program to add a variable joined it to that line. Reverting now leaves the file
  exactly as it was.
- A script that ran to the end no longer exits with an error and "Failed to relaunch the script with
  administrator privileges" when no key can be read at the closing prompt.
- "Clear Snap application cache" and "Clear Firefox crash reports" delete folders too, not only files.
  The second also covers `~/.config/mozilla/firefox`, where Firefox 147 and later keep new profiles.
- "Clear clicked links history in Thunderbird" deletes `places.sqlite-wal`; it looked for
  `places.sqlite.wal`. The Thunderbird cleanup scripts also cover `~/.config/thunderbird`.
- "Disable connectivity checks" reports whether NetworkManager reloaded its configuration instead of
  always saying it did.
- Reverting "Remove Zorin OS census unique ID" no longer creates an ID on systems without Zorin OS
  census.

Repository:

- The repository is now `Turtlecute33/Debloat.net`; GitHub redirects the old address. The package is
  named `debloat.net`, so generated scripts open with "debloat.net: ..." instead of "privacy.sexy: ...".
  The scripts keep their `privacy.sexy` state names, so reverting still works on machines where earlier
  scripts ran.
- Each push runs one Ubuntu pipeline (lint, tests, build and E2E). Link checks and the macOS, Windows
  and Docker runs moved to a weekly schedule.

## 0.17.1 (2026-11-10)

The page does less work while it loads. With the CPU slowed down four times, which roughly matches what
PageSpeed Insights measured (410 ms), the page was blocked for about 400 ms of long tasks after the
first paint; now it is about 160 ms. No script changes.

- Only the scripts of the operating system on screen are prepared in the background after the page
  loads. Preparing all three kept the page busy for several seconds, even for visitors on macOS or
  Linux, and some Windows scripts take over 100 ms each. A system's scripts are prepared when you
  switch to it.
- Before the first paint the script list builds only the rows that fit in the window, and it prepares a
  script's code only when its row is shown. The remaining rows follow a few per frame, as before.
- The code preview is built in a step of its own after the editor downloads, and the system and preset
  pickers no longer force a layout of the whole page while the page is being built.
- The 14 interface icons ship with the app (about 3 KB) instead of as 14 separate downloads, so they no
  longer disappear for a moment while the page starts.
- Repository: a new README with current screenshots, an updated contributing guide and security policy,
  and shorter issue forms.

## 0.17.0 (2026-11-10)

The site has moved to its own domain, debloat.net. Every old privacy.turtlecute.org address forwards to the
same page on debloat.net, so bookmarks and shared links keep working.

- The top bar, page titles, canonical links, link previews, structured data, sitemap, `robots.txt`,
  `llms.txt` and the web app manifest now use debloat.net. "privacy.sexy Revamped" and
  privacy.turtlecute.org stay listed as alternate names, so searches for either still find the site.
- Downloaded scripts now start with the site's address (`https://debloat.net`) instead of the GitHub
  repository URL.
- The link preview image shows the new address; its URL revision changed so cached previews refresh.
- If you installed the site as an app, reinstall it from the new address.
- The external link check now lists links whose server refuses automated requests (401, 403, 406, 429,
  501) as unverified instead of failing. Removed pages and dead hosts still fail it.

## 0.16.3 (2026-11-09)

The site now goes by its own address, privacy.turtlecute.org. "privacy.sexy" is the upstream project's
domain, so a name that led with it taught visitors to type the original's address.

- The top bar, link previews (site name and image), the catalog and comparison pages, the web app
  manifest, `llms.txt` and the structured data now name the site privacy.turtlecute.org.
- Page titles and descriptions still say "privacy.sexy fork", and "privacy.sexy Revamped" remains a
  listed alternate name, so searches for either keep finding the site.
- The link preview image is a minimal card: the address, one headline and "The actively maintained fork
  of privacy.sexy". Its URL revision changed again so cached previews refresh.
- Desktop, 993 to 1035px wide: the preset picker no longer runs under the search field.

## 0.16.2 (2026-11-09)

- The link preview image shown when the site is shared (Open Graph and Twitter card) now matches the
  redesign: the light glass look, the new logo and a small picture of the workbench. Its URL carries a
  revision so previews cached by Telegram, X, LinkedIn and Facebook pick up the new image.
- Three Windows citations (BleepingComputer, Windows Latest and The Hacker News) now point to archived
  copies. These sites block GitHub's servers, which made the external link check fail on several pushes.

## 0.16.1 (2026-11-09)

### Fixes

- Desktop: on screens wider than the workbench, making the window shorter than 620px moved the whole
  workbench sideways by half a scrollbar when the page started to scroll. It now stays in place.
- The external link check no longer fails on GNOME's GitLab, which rejects its requests on some runs
  while the pages are reachable.

## 0.16.0 (2026-11-09)

A redesigned interface that uses less CPU, plus pages and files that make the catalog easier for search
engines and AI answer engines to read. No script changes.

### Interface

- The page is now a desktop-style workbench: one bar for the system, preset and search, then the
  categories, the script list and the generated script side by side, with only the panels scrolling.
  On narrow screens it stacks into a scrolling page.
- Light and dark appearances follow the system setting, including the code editor's colours. The
  interface uses the platform's own font instead of downloading two display fonts.
- The backdrop behind the glass panels is softer, so small text stays readable. The light-mode footer
  text now meets WCAG AA contrast. If your system asks for reduced transparency, the panels are nearly
  opaque.
- The top bar shows the running version, linked to its release notes.

### Performance

- Only tooltips and the download dialog blur what is behind them. The large panels blurred a backdrop
  that never moves, which looked the same but redid the blur on every scrolled frame and hover. CPU per
  scrolled frame: 16.2 ms to 1.85 ms with software rendering, 1.30 ms to 0.95 ms with GPU rendering.
- Selecting or deselecting a script updates only the changed lines of the generated script instead of
  rebuilding all of it, cutting the script work per click with a large selection from 11.5 ms to 4.5 ms.
- The code editor no longer keeps an undo history of every update. It grew by about 1 MB per click with
  a large selection for as long as the tab stayed open.

### Search engines and AI answer engines

- The home page links to the Windows, macOS and Linux catalogs and the alternatives page, which were
  previously reachable only through the sitemap.
- New `/llms.txt` summarizes the tool, how it handles data and its catalogs, and `/llms-full.txt` lists
  every tweak with its recommendation tier. `robots.txt` points to both.
- The structured data now carries the current version (it said 0.13.8) and links the repository and the
  upstream project.

### Fixes

- Deploys would have failed at the prerender step after the redesign, which changed a label the
  prerender check looked for.
- The web manifest still used the old navy theme colour.

## 0.15.0 (2026-11-09)

140 new scripts across Windows, macOS and Linux, reviewed after they were written: the generated code of
every script was compiled and syntax-checked, and the Firefox, ufw and other shared functions were run
against simulated systems.

### New scripts

140 new scripts: 41 for Windows, 47 for macOS and 52 for Linux. Each one was checked against vendor
documentation, and none of them sets or reverts anything an existing script already changes. The only
overlap is that the new Chrome, Chromium and Brave cache cleanups on Linux delete part of what "Clear
user-specific cache" already deletes.
Recommendation levels are conservative: `standard` only where nothing a typical user relies on changes,
`strict` where privacy costs some convenience, and no preset for anything that deletes data, can cut off
access or changes how the system works day to day.

- All platforms: telemetry opt-outs for development tools (Next.js, Nuxt, Astro, Angular CLI, Storybook,
  Turborepo, HashiCorp tools, Azure CLI, Google Cloud CLI, Hugging Face Hub and vcpkg), and a new
  "Configure Brave" category (product analytics, usage ping, Web Discovery Project, Rewards, Wallet, the
  Leo AI assistant, and VPN on Windows and macOS, where Brave offers it).
- Windows: automatic proxy discovery (WPAD), IPv6 transition technologies, network device discovery,
  IP source routing and ICMP redirects; the highest User Account Control level; account details, the last
  user name and the password reveal button on the sign-in screen; potentially unwanted app blocking in
  Defender; page file clearing at shutdown; blocking macros in Office files from the internet and
  unsigned macros; Find My Device; personalized website recommendations in Start; Edge and Chrome
  running in the background; and cleanup of PowerShell history, Remote Desktop history, folder view
  history, program usage history, the Delivery Optimization cache and superseded component versions.
- macOS: Firefox privacy hardening (previously Linux only); password hints and the user list on the login
  window; Screen Sharing, SMB file sharing and Bluetooth file sharing; the full website address in Safari;
  an opt-in script that stops Terminal from keeping a separate zsh history per window; and cleanup of zsh
  session history, Python history, saved application state, the Quick Look thumbnail cache, recent items
  and Finder's recent folders.
- Linux: TTY line discipline autoloading, core dumps of privileged programs, runtime kernel loading
  (kexec), FireWire direct memory access and rarely used filesystems; GNOME automount, autorun and lock
  screen notifications; a ufw firewall that keeps SSH sessions reachable; KDE activity tracking; Ubuntu
  Insights; Chrome policies and Thunderbird telemetry; and cleanup of Chrome, Chromium and Brave data and
  of KDE activity history.
- macOS and Linux: cleanup of command-line tool history (Vim, less, Node.js, MySQL, PostgreSQL, SQLite,
  irb and the wget HSTS list), and opt-in scripts that stop less, Node.js and MySQL from keeping history.

Ideas that could not be verified or reverted safely are recorded under "Rejected by vetting" in
[script-proposals.md](./docs/script-proposals.md).

### Fixes

- Firefox and Thunderbird: reverting a preference whose new value equals the application's default, such
  as turning First-Party Isolation back on, no longer stops with "changed after privacy.sexy applied it".
  The application leaves such a preference out of `prefs.js`, which the check treated as a change.
- Linux: Firefox scripts also find profiles in `~/.config/mozilla/firefox`, where Firefox 147 and later
  create them on a new installation.
- Linux: "Enable Firefox network partitioning" is no longer recommended, because Firefox 141 removed its
  preference and always partitions network state.

### Known limitations

- macOS: the Brave scripts write `/Library/Managed Preferences/com.brave.Browser.plist`, the only place
  Brave reads these policies from on a Mac without device management. It has not been confirmed whether
  macOS keeps a file there across restarts when no configuration profile installed it.
- Firefox on macOS and Linux: reverting while Firefox is open only prints a warning. Firefox can then
  write the changed preference back when it quits, so quit Firefox before reverting.
- Windows: reverting a development tool telemetry script also removes the variable if you had set the
  same value yourself before running the script.
- The limitations listed for 0.14.0 still apply.

## 0.14.0 (2026-11-09)

The first release of this fork. It follows a full review of the scripts, the application and the build:
every generated Windows PowerShell command is now checked by the real PowerShell parser, and every
generated macOS and Linux script by `bash -n`.

### Scripts that did nothing or failed

- Windows: all 30 "Disable ... feature" scripts generated PowerShell that did not parse, so they changed
  nothing when applied or reverted.
- Windows: reverting "Disable automatic OneDrive installation" failed to parse on every Windows version.
- Windows: the Internet Explorer CEIP opt-out wrote the value that allows participation.
- Windows: "Disable tailored experiences with diagnostic data", "Disable Windows Spotlight" and
  "Disable local search history" only wrote machine-wide (`HKLM`) values for policies that Windows reads
  per user. They now also write the per-user (`HKCU`) values.
- Windows: registry string data containing double quotes lost them, so "Disable Outlook automatic
  installation" wrote `[MS_Outlook]` instead of `["MS_Outlook"]`.
- Windows: "Disable WinGet telemetry" did nothing on systems where WinGet's settings file does not exist
  yet; the file is now created.
- Windows: re-running a feature script before a restart reported a failure for a feature that was
  already being disabled.
- Linux: "Disable weekly `pkgstats` submission" came back at the next boot; the timer is now masked.
- Linux: "Disable Whoopsie service" left `whoopsie.path`, which restarts the service after a crash.
- macOS: turning off recent applications in the Dock now restarts the Dock so the change applies.

### Safety

- macOS: "Clear File Quarantine attribute from downloaded files" pasted file names into shell code that
  runs as root, so a downloaded file with a crafted name could run its own commands. File names are now
  passed as arguments.
- macOS: log and cache clearing ran `rm -rf` on unquoted paths as root, so a home folder with a space in
  its name could delete the wrong directories.
- macOS: Composer, gem, Docker, npm, Yarn, pyenv and Google Software Update cleanups ran user-owned
  programs as root. They now run as the signed-in user.
- macOS: Homebrew, .NET and PowerShell telemetry opt-outs created `~/.bash_profile`, which silently
  stopped bash from reading an existing `~/.profile`. They now follow bash's own startup-file order.
- Linux: kernel hardening scripts no longer lower a stricter value that is already set (for example
  `kptr_restrict=2`).
- Linux: "Clear screenshots" searched the whole home folder; it now only looks in the default screenshot
  folders.
- Linux: removing a pacman package no longer removes every package that depends on it, and no longer
  matches unrelated packages that only mention its name.
- Windows: "Remove empty OneDrive folders" could delete folders that contained only hidden files.
- Windows: "Clear recent files and folders history" no longer deletes taskbar jump lists and pinned items.
- Windows: the Paint generative AI script no longer wipes other Paint policies set by Group Policy or MDM.
- Windows: scripts whose names hide data loss now say so, for example
  "Clear Outlook user data (permanently deletes local mail, signatures and macros)".

### Reverts

- Windows: reverting a removed capability now re-adds only what privacy.sexy removed. Before, reverting
  "Remove OpenSSH Server" installed the server on machines that never had it.
- macOS: reverting printer sharing, remote printing, remote printer administration, the application
  firewall, stealth mode and Remote Management restores the previous state instead of turning them on.
- Linux: services that cannot be disabled the usual way (`static` units) can now be reverted.

### Stability

- A failing step no longer ends the whole generated script. The embedded PowerShell runner on Windows and
  the preference helper on macOS used to exit, skipping every later script, and on Windows the window
  closed before the error could be read.
- Windows: PowerShell now starts without loading the user's profile, which made runs much slower on
  machines with a heavy profile and could change how commands behaved.
- Windows: several helpers handled file names containing `[` or `]` incorrectly, or stopped at the first
  missing file; hosts-file entries no longer merge into a last line without a line break; JSON settings
  files keep their non-ASCII characters.
- Script names with `&`, `<`, `>`, `|`, `^` or `%` are now printed and commented correctly in batch files.

### Website

- The page no longer measures about a million pixels tall before it finishes loading on phones, or
  permanently without JavaScript: the pre-rendered code preview is now plain text.
- A broad search no longer freezes the page: results appear at once and fill in progressively.
- Tooltips no longer slow down scrolling the more of them have been opened, and Escape closes them.
- If the site fails to start, for example because a cached page refers to files a new deploy replaced, it
  reloads once and otherwise says so, instead of showing a page that looks ready but does nothing.
- Choosing the Standard, Strict or All preset now applies its reverted scripts instead of leaving the
  selection on "Custom". Toggling revert keeps a script in place in the generated file.
- Closing a search returns to the category you were viewing.
- Search matches the same text in every locale (it missed "IPv6" under a Turkish locale) and compiles
  fewer scripts while searching.
- Loading the collections uses about 40 MB less memory and compiles a third faster.
- If the code editor fails to load, it retries on the next interaction instead of showing a spinner
  forever. Closing a dialog no longer scrolls the page to the top and back.
- The privacy claims on the page now describe the anonymous, cookie-free page-view count accurately.

### Build and release

- Production deploys now wait for the unit and integration tests, and a running deploy is no longer
  cancelled by the next push.
- Production dependencies have no known vulnerabilities (Vue, markdown-it and source-map-js updated).
- The Docker image uses Node 22, like the deploy, and no longer downloads unused browsers.
- New tests guard against the defects above: PowerShell syntax, cmd's line-length limit, `%` handling,
  scripts that end the whole run, and file names pasted into shell code.

### Known limitations

- Windows: a user profile path containing an apostrophe (for example `C:\Users\D'Amico`) makes some
  cleanup commands and TrustedInstaller operations fail. They fail without changing anything.
- Windows: when a standard user elevates with an administrator's credentials, per-user settings apply to
  the administrator's profile.
- Development tooling (Vitest, Cypress, the ESLint stack) has known advisories that need major-version
  upgrades. None of it ships to the website.
