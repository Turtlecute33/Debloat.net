import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

/*
  A wrong name or value is accepted without an error by Windows, by browsers and by command-line
  tools, and then does nothing. These tests keep the names and values that the vendors document.
*/

const collections = loadCollections(new ProjectDetailsStub());

function getScripts(os: OperatingSystem): readonly Script[] {
  return collections.find((collection) => collection.os === os)!.getAllScripts();
}

function getScript(os: OperatingSystem, name: string): Script {
  const script = getScripts(os).find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}" in ${OperatingSystem[os]}`);
  }
  return script;
}

const EDGE = 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge';
const CHROME = 'HKLM\\SOFTWARE\\Policies\\Google\\Chrome';
const BRAVE = 'HKLM\\SOFTWARE\\Policies\\BraveSoftware\\Brave';
const FIREFOX = 'HKLM\\SOFTWARE\\Policies\\Mozilla\\Firefox';
const THUNDERBIRD = 'HKLM\\SOFTWARE\\Policies\\Mozilla\\Thunderbird';
const ACROBAT = 'HKLM\\SOFTWARE\\Policies\\Adobe\\Adobe Acrobat\\DC\\FeatureLockDown';
const READER = 'HKLM\\SOFTWARE\\Policies\\Adobe\\Acrobat Reader\\DC\\FeatureLockDown';
const ZOOM = 'HKLM\\SOFTWARE\\Policies\\Zoom\\Zoom Meetings\\General';

const REGISTRY_VALUES: Readonly<Record<string, readonly string[]>> = {
  'Enable encrypted DNS lookups in Chrome (other policies turn them off)': [
    `${CHROME}!DnsOverHttpsMode=automatic`,
  ],
  'Enable encrypted DNS lookups in Edge (other policies turn them off)': [
    `${EDGE}!DnsOverHttpsMode=automatic`,
  ],
  'Enable encrypted DNS lookups in Brave (other policies turn them off)': [
    `${BRAVE}!DnsOverHttpsMode=automatic`,
  ],
  'Disable Edge news feed on the new tab page': [`${EDGE}!NewTabPageContentEnabled=0`],
  'Disable automatic Edge sign-in with your Windows account (sync needs manual sign-in)': [
    `${EDGE}!ImplicitSignInEnabled=0`, `${EDGE}!WebToBrowserSignInEnabled=0`,
  ],
  'Disable Edge first-run setup and browser data import': [
    `${EDGE}!HideFirstRunExperience=1`, `${EDGE}!AutoImportAtFirstRun=4`,
  ],
  'Disable Edge tab data collection for tab groups': [`${EDGE}!TabServicesEnabled=0`],
  'Disable Edge page text upload in reading mode': [
    `${EDGE}!EdgeReadingModeServiceBasedExtractionEnabled=0`,
  ],
  'Disable Edge browsing data sharing with Windows search': [
    `${EDGE}!LocalBrowserDataShareEnabled=0`,
  ],
  'Disable Edge trending searches in the address bar': [
    `${EDGE}!AddressBarTrendingSuggestEnabled=0`,
  ],
  'Enable enhanced security in Edge on unfamiliar websites (may slow down some websites)': [
    `${EDGE}!EnhanceSecurityMode=1`,
  ],
  'Disable Edge page preloading (pages may open slightly slower)': [
    `${EDGE}!NetworkPredictionOptions=2`,
  ],
  'Disable Edge payment method checks by websites (may hide express checkout buttons)': [
    `${EDGE}!PaymentMethodQueryEnabled=0`,
  ],
  'Disable Chrome diagnostic log uploads from Google Meet': [
    `${CHROME}!WebRtcTextLogCollectionAllowed=0`,
  ],
  'Disable Chrome page preloading (pages may open slightly slower)': [
    `${CHROME}!NetworkPredictionOptions=2`,
  ],
  'Disable Chrome payment method checks by websites (may hide express checkout buttons)': [
    `${CHROME}!PaymentMethodQueryEnabled=0`,
  ],
  'Disable Chrome default browser prompt (turns off the Make default button in Chrome)': [
    `${CHROME}!DefaultBrowserSettingEnabled=0`,
  ],
  'Disable Chrome sign-in and profile suggestions': [`${CHROME}!SigninInterceptionEnabled=0`],
  'Minimize Chrome feature experiments (new features may arrive later)': [
    `${CHROME}!ChromeVariations=1`,
  ],
  'Disable Brave News': [`${BRAVE}!BraveNewsDisabled=1`],
  'Disable Brave Talk': [`${BRAVE}!BraveTalkDisabled=1`],
  'Disable Thunderbird telemetry': [`${THUNDERBIRD}!DisableTelemetry=1`],
  'Disable Thunderbird donation and survey notifications': [
    `${THUNDERBIRD}\\InAppNotification!DonationEnabled=0`,
    `${THUNDERBIRD}\\InAppNotification!SurveyEnabled=0`,
  ],
  'Disable Thunderbird start page (leaves the message pane empty at startup)': [
    `${THUNDERBIRD}\\Preferences!mailnews.start_page.enabled=0`,
  ],
  'Disable Firefox search suggestions (removes search suggestions in the address bar)': [
    `${FIREFOX}!SearchSuggestEnabled=0`,
  ],
  'Enable HTTPS-Only Mode in Firefox (warns before opening sites without HTTPS)': [
    `${FIREFOX}!HttpsOnlyMode=enabled`,
  ],
  'Enable Firefox tracking protection in all windows (may break some websites)': [
    `${FIREFOX}\\EnableTrackingProtection!Value=1`,
  ],
  'Enable Global Privacy Control in Firefox': [
    `${FIREFOX}\\Preferences!privacy.globalprivacycontrol.enabled=1`,
  ],
  'Disable WebRTC exposure of your other network addresses in Firefox (may break some video calls)': [
    `${FIREFOX}\\Preferences!media.peerconnection.ice.default_address_only=1`,
  ],
  'Disable Firefox remote feature changes between updates (delays fixes, may remove features)': [
    `${FIREFOX}!DisableRemoteImprovements=1`,
  ],
  'Disable Firefox page preloading (pages may open slightly slower)': [
    `${FIREFOX}!NetworkPrediction=0`,
    `${FIREFOX}\\Preferences!network.http.speculative-parallel-limit=0`,
    `${FIREFOX}\\Preferences!network.prefetch-next=0`,
  ],
  'Disable Adobe Acrobat and Reader upgrade offers and startup messages (also hides product notices)': [
    `${READER}!bAcroSuppressUpsell=1`, `${READER}\\cIPM!bShowMsgAtLaunch=0`,
    `${ACROBAT}!bAcroSuppressUpsell=1`, `${ACROBAT}\\cIPM!bShowMsgAtLaunch=0`,
  ],
  'Disable JavaScript in Adobe Acrobat and Reader (breaks some interactive forms)': [
    `${READER}!bDisableJavaScript=1`, `${ACROBAT}!bDisableJavaScript=1`,
  ],
  'Disable Zoom prompts to take AI notes in other apps': [
    `${ZOOM}!EnableAutoDetectedVoiceActivity=0`,
  ],
  'Disable automatic Zoom network diagnostics reports': [`${ZOOM}!EnableDiagnosticAutoDetect=0`],
  'Disable GitHub Copilot in Visual Studio (also blocks paid Copilot plans)': [
    'HKLM\\SOFTWARE\\Policies\\Microsoft\\VisualStudio\\Copilot!DisableCopilot=1',
  ],
  'Disable built-in browsing in the Microsoft Copilot app (opens links in your default browser)': [
    'HKLM\\SOFTWARE\\Policies\\Microsoft\\Copilot!BrowsingEnabled=0',
  ],
  'Disable Windows Script Host (breaks .vbs and .js scripts)': [
    'HKLM\\SOFTWARE\\Microsoft\\Windows Script Host\\Settings!Enabled=0',
    'HKLM\\SOFTWARE\\Wow6432Node\\Microsoft\\Windows Script Host\\Settings!Enabled=0',
  ],
  'Enable strict Authenticode signature verification (may flag some installers as unsigned)': [
    'HKLM\\SOFTWARE\\Microsoft\\Cryptography\\Wintrust\\Config!EnableCertPaddingCheck=1',
    'HKLM\\SOFTWARE\\Wow6432Node\\Microsoft\\Cryptography\\Wintrust\\Config!EnableCertPaddingCheck=1',
  ],
  'Enable required SMB signing (breaks guest shares and NAS devices without signing)': [
    'HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanWorkstation\\Parameters!RequireSecuritySignature=1',
    'HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters!RequireSecuritySignature=1',
  ],
  'Disable online font downloads by Windows (some text may show in a substitute font)': [
    'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System!EnableFontProviders=0',
  ],
  'Disable automatic sign-in after restarts and updates (first sign-in after an update takes longer)': [
    'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System!DisableAutomaticRestartSignOn=1',
  ],
  'Disable remote app installation from Microsoft Store': [
    'HKLM\\SOFTWARE\\Policies\\Microsoft\\PushToInstall!DisablePushToInstall=1',
  ],
  'Disable cloud file suggestions in File Explorer (hides shared and recommended online files)': [
    'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Explorer!DisableGraphRecentItems=1',
  ],
};

const VARIABLES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'Disable GitHub CLI telemetry': { GH_TELEMETRY: 'false' },
  'Disable Vercel CLI telemetry': { VERCEL_TELEMETRY_DISABLED: '1' },
  'Disable Cloudflare Wrangler telemetry': { WRANGLER_SEND_METRICS: 'false' },
  'Disable Expo CLI telemetry': { EXPO_NO_TELEMETRY: '1' },
  'Disable Supabase CLI telemetry': { SUPABASE_TELEMETRY_DISABLED: '1' },
  'Disable Claude Code telemetry and error reports (turns off some features)': {
    DISABLE_TELEMETRY: '1', DISABLE_ERROR_REPORTING: '1',
  },
  'Disable AWS CDK CLI telemetry': { CDK_DISABLE_CLI_TELEMETRY: 'true' },
  'Disable Cypress telemetry and crash reports': {
    CYPRESS_DISABLE_GUEST_TELEMETRY: '1', CYPRESS_CRASH_REPORTS: '0',
  },
  'Disable Gradio analytics': { GRADIO_ANALYTICS_ENABLED: 'False' },
  'Disable Streamlit usage statistics': { STREAMLIT_BROWSER_GATHER_USAGE_STATS: 'false' },
  'Disable Anaconda and Miniconda telemetry': {
    CONDA_ANACONDA_ANON_USAGE: 'no', CONDA_PLUGINS_ANACONDA_TELEMETRY: 'false',
  },
  'Disable PlatformIO telemetry': { PLATFORMIO_SETTING_ENABLE_TELEMETRY: 'no' },
};

function readVariables(os: OperatingSystem, code: string): Record<string, string> {
  const pattern = {
    [OperatingSystem.Windows]: /\$variableName = '([^']+)'; \$desiredValue = '([^']*)'/g,
    [OperatingSystem.macOS]: /profile_line='export (\w+)=([^']*)'/g,
    [OperatingSystem.Linux]: /variable='([^']+)'\s+value='([^']*)'\s+declaration_file=/g,
  }[os as OperatingSystem.Windows | OperatingSystem.macOS | OperatingSystem.Linux];
  return Object.fromEntries(Array.from(code.matchAll(pattern), (match) => [match[1], match[2]]));
}

describe('documented settings', () => {
  describe('writes the documented registry values and deletes only these on revert', () => {
    it.each(Object.entries(REGISTRY_VALUES))('%s', (name, expected) => {
      const { execute, revert } = getScript(OperatingSystem.Windows, name).code;

      const written = Array.from(
        execute.matchAll(/:: Set the registry value: "([^"]+)"\s+(?:::[^\n]*\s+)?[^\n]*?\$data =\s+'([^']*)'/g),
        (match) => `${match[1]}=${match[2]}`,
      );
      const deleted = Array.from(
        (revert ?? '').matchAll(/reg delete '([^']+)' \/v '([^']+)'/g),
        (match) => `${match[1]}!${match[2]}`,
      );

      expect(written).to.deep.equal(expected);
      expect(deleted).to.have.members(expected.map((value) => value.slice(0, value.lastIndexOf('='))));
    });
  });

  describe.each([
    OperatingSystem.Windows, OperatingSystem.macOS, OperatingSystem.Linux,
  ])('sets the documented opt-out variables (%s)', (os) => {
    it.each(Object.entries(VARIABLES))('%s', (name, expected) => {
      expect(readVariables(os, getScript(os, name).code.execute)).to.deep.equal(expected);
    });
  });

  it('sets the Gradio opt-out in one script only', () => {
    // It was also part of the Hugging Face script, so reverting one script undid the other.
    const names = collections.flatMap((collection) => collection.getAllScripts())
      .filter((script) => script.code.execute.includes('GRADIO_ANALYTICS_ENABLED'))
      .map((script) => script.name);

    expect(new Set(names)).to.deep.equal(new Set(['Disable Gradio analytics']));
  });

  it('gives every browser policy on Linux one script', () => {
    // The policy name is the file name, so the revert of one script would delete the other's file.
    const scriptsByFile = new Map<string, string[]>();
    for (const script of getScripts(OperatingSystem.Linux)) {
      for (const [, directory, policy] of script.code.execute.matchAll(
        /policy_directory='([^']+)'\s+policy_name='([^']+)'/g,
      )) {
        const file = `${directory}/${policy}`;
        scriptsByFile.set(file, [...(scriptsByFile.get(file) ?? []), script.name]);
      }
    }
    const shared = [...scriptsByFile].filter(([, scripts]) => new Set(scripts).size > 1);

    expect(scriptsByFile.size).to.be.greaterThan(10);
    expect(shared).to.deep.equal([], formatAssertionMessage(['Shared policy files:', JSON.stringify(shared)]));
  });

  describe('keeps encrypted DNS lookups on in browsers that a preset sets policies for', () => {
    // Chromium turns it off as soon as one machine policy exists, unless a policy sets it.
    const { Windows, macOS, Linux } = OperatingSystem;
    it.each([
      { browser: 'Chrome', os: Windows, policies: 'Policies\\Google\\Chrome' },
      { browser: 'Edge', os: Windows, policies: 'Policies\\Microsoft\\Edge' },
      { browser: 'Brave', os: Windows, policies: 'Policies\\BraveSoftware\\Brave' },
      { browser: 'Brave', os: macOS, policies: 'com.brave.Browser.plist' },
      { browser: 'Chrome', os: Linux, policies: '/etc/opt/chrome/policies/managed' },
      { browser: 'Brave', os: Linux, policies: '/etc/brave/policies/managed' },
    ])('$browser ($os)', ({ browser, os, policies }) => {
      const levels = getScripts(os)
        .filter((script) => script.level !== undefined && script.code.execute.includes(policies))
        .map((script) => script.level!);
      const script = getScript(
        os,
        `Enable encrypted DNS lookups in ${browser} (other policies turn them off)`,
      );

      expect(levels.length).to.be.greaterThan(1);
      expect(script.level).to.equal(Math.min(...levels));
      expect(script.code.execute).to.match(/DnsOverHttpsMode[\s\S]*automatic/);
      expect(script.code.revert).to.include('DnsOverHttpsMode');
    });
  });

  it('leaves later versions of the Copilot app installed instead of hiding them', () => {
    const versionCheck = "[version]'150.0.0.0'";
    const scripts = getScripts(OperatingSystem.Windows)
      .filter((script) => script.code.execute.includes(versionCheck));

    expect(scripts.map((script) => script.name)).to.deep.equal([
      'Remove "Microsoft Copilot" app (formerly Microsoft 365 Copilot and Office)',
    ]);
    const { execute } = scripts[0].code;
    expect(execute.indexOf(versionCheck)).to.be.lessThan(execute.indexOf('| Remove-AppxPackage'));
  });

  it('skips a kernel setting that the kernel does not have, before writing its file', () => {
    const { execute } = getScript(
      OperatingSystem.Linux,
      'Disable unprivileged io_uring access (may break some databases and virtual machines)',
    ).code;

    expect(execute).to.include("kernel_skip_if_missing='true'");
    expect(execute.indexOf('! -e "/proc/sys/')).to.be.greaterThan(-1);
    expect(execute.indexOf('! -e "/proc/sys/')).to.be.lessThan(execute.indexOf('sudo tee -a "$config_file"'));
  });

  describe('changes Visual Studio Code settings on macOS', () => {
    // The code runs in `osascript`. The stubs replace the two objects that only exist there.
    const { execute } = getScript(
      OperatingSystem.macOS,
      'Disable AI features in Visual Studio Code (removes Copilot chat and inline suggestions)',
    ).code;
    const source = /<<'EOF'\n([\s\S]*?)\nEOF\n/.exec(execute)?.[1] ?? '';

    function change(content: string | undefined, value: string) {
      const output: string = runInNewContext(`${source}\nrun(args)`, {
        ObjC: { import: () => undefined, unwrap: (text: unknown) => text },
        $: { NSString: { stringWithContentsOfFileEncodingError: () => content } },
        args: [content === undefined ? '' : 'settings.json', 'chat.disableAIFeatures', value],
      });
      const [format, previous, ...lines] = output.split('\n');
      return { format, previous, settings: JSON.parse(lines.join('\n')) };
    }

    it('keeps the other settings of a file with comments, and text that looks like a comment', () => {
      const result = change(
        '{\n  // theme\n  "url": "http://x/*y*/ ,]", /* a */\n  "name": "Zoë 🙂",\n  "list": [1, 2,],\n}',
        'true',
      );

      expect(result).to.deep.equal({
        format: 'comments',
        previous: 'absent',
        settings: {
          url: 'http://x/*y*/ ,]', name: 'Zoë 🙂', list: [1, 2], 'chat.disableAIFeatures': true,
        },
      });
    });

    it.each([undefined, '', '  \n'])('treats a missing or empty file as default settings (%j)', (content) => {
      expect(change(content, 'true')).to.deep.equal({
        format: 'plain', previous: 'absent', settings: { 'chat.disableAIFeatures': true },
      });
    });

    it('removes the setting when it was not there before', () => {
      expect(change('{"a":1,"chat.disableAIFeatures":true}', 'absent')).to.deep.equal({
        format: 'plain', previous: 'true', settings: { a: 1 },
      });
    });

    it.each(['[]', 'null', '{"a":', '3'])('refuses a file that holds no settings (%s)', (content) => {
      expect(() => change(content, 'true')).to.throw();
    });
  });
});
