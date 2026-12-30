/*
 * The guides: pages that answer one question each, such as how to turn off Windows 11 telemetry,
 * and that the catalog index cannot answer.
 *
 * The rules at the top of pages.mjs apply here too: a guide holds prose written for this site,
 * script names and tiers, and never the catalog's `docs:` text. Numbers and lists of tweaks come
 * from the collection. Read them with findScripts() and findCategory(), which stop the build when a
 * script was renamed or removed, so a guide cannot list something that is gone, and print them with
 * renderScriptList() from pages.mjs. Give findScripts() the tier too when the text says that a
 * preset selects a script, or that no preset does. renderBuilderLink() opens the builder at a
 * search, as in `/?os=windows&search=recall`, and stops the build when the search finds nothing.
 *
 * To add a guide, add an object to GUIDES:
 *
 *   path           Address with both slashes, for example '/debloat-windows-11/'.
 *   system         The `key` of its collection: 'windows', 'macos' or 'linux'. The catalog page of
 *                  that system links to the guide.
 *   label          Text of the links to the guide.
 *   title          The <title>. `h1` is the heading and `description` the meta description.
 *   datePublished  When the guide went online, as YYYY-MM-DD.
 *   reviewed       When someone last checked the guide against its sources, as YYYY-MM-DD. Typed by
 *                  that person, never filled in from the build date.
 *   renderBody     Gets the collection of `system` and returns the HTML below the heading.
 *
 * The sitemap, llms.txt, the footer of the static pages, the 404 page and the catalog page then
 * link to it, and the masthead does for the path in HUB_GUIDE_PATH (layout.mjs). Two links are
 * added by hand in the same change: the home page footer (TheFooter.vue) and README.md.
 */
import { collectScripts } from './collection-reader.mjs';
import {
  escapeHtml, renderGuideLinks, renderPage, SITE_NAME, slugify,
} from './layout.mjs';
import { countScripts, renderScriptList, renderTierTag } from './pages.mjs';

export const GUIDES = [
  {
    path: '/debloat-windows-11/',
    system: 'windows',
    label: 'Debloat Windows 11',
    title: 'How to debloat Windows 11 with a script you can read first',
    description:
      'Pick the tweaks, read every command, then run one script. What the Standard and Strict '
      + 'presets change, what can break, how to undo it and what was tested.',
    h1: 'How to debloat Windows 11',
    datePublished: '2026-12-25',
    reviewed: '2026-12-25',
    renderBody: renderDebloatGuide,
  },
  {
    path: '/disable-windows-11-telemetry/',
    system: 'windows',
    label: 'Disable telemetry',
    title: 'Disable Windows 11 telemetry: what you can and cannot turn off',
    description:
      'On Home and Pro, Windows always sends required diagnostic data. What the setting, the '
      + 'policy, the DiagTrack service and a hosts block stop, and what they break.',
    h1: 'How to disable telemetry in Windows 11',
    datePublished: '2026-12-25',
    reviewed: '2026-12-25',
    renderBody: renderTelemetryGuide,
  },
  {
    path: '/disable-recall-and-copilot/',
    system: 'windows',
    label: 'Disable Recall and Copilot',
    title: 'Disable Recall and remove Copilot in Windows 11',
    description:
      'Recall exists only on Copilot+ PCs and is off until you opt in. How to remove it, uninstall '
      + 'the Copilot app, turn off Click to Do, and what works on Home.',
    h1: 'How to disable Recall and remove Copilot in Windows 11',
    datePublished: '2026-12-25',
    reviewed: '2026-12-25',
    renderBody: renderRecallGuide,
  },
  {
    path: '/windows-11-bloatware-list/',
    system: 'windows',
    label: 'Windows 11 bloatware list',
    title: 'Windows 11 bloatware list: what to remove and what to keep',
    description:
      'Preinstalled Windows 11 apps by what happens without them: safe to remove, gone from the '
      + 'Store, only if unused, and leave alone. And how to get an app back.',
    h1: 'Windows 11 bloatware list',
    datePublished: '2026-12-25',
    reviewed: '2026-12-25',
    renderBody: renderBloatwareGuide,
  },
];

export function renderGuidePages(collections, guides = GUIDES) {
  return guides.map((guide) => {
    const collection = collections.find((candidate) => candidate.key === guide.system);
    if (!collection) {
      throw new Error(`The guide ${guide.path} belongs to "${guide.system}", which has no collection.`);
    }
    return {
      path: guide.path,
      title: guide.title,
      description: guide.description,
      html: renderPage({
        path: guide.path,
        title: guide.title,
        description: guide.description,
        h1: guide.h1,
        breadcrumb: [
          { name: SITE_NAME, path: '/' },
          { name: collection.name, path: `/${collection.slug}/` },
          { name: guide.label, path: guide.path },
        ],
        guides,
        ogType: 'article',
        datePublished: guide.datePublished,
        reviewed: guide.reviewed,
        body: guide.renderBody(collection),
      }),
    };
  });
}

/*
 * The scripts with these exact names, in the given order. With a `tier` ('standard', 'strict' or
 * 'none') it also throws when a script has another one, so that a sentence about a preset cannot
 * outlive a change of that preset.
 */
export function findScripts(collection, names, tier = undefined) {
  const scripts = collection.categories.flatMap((category) => collectScripts(category));
  const scriptsByName = new Map(scripts.map((script) => [script.name, script]));
  return names.map((name) => {
    const script = scriptsByName.get(name);
    if (!script) {
      throw new Error(`A guide lists "${name}", which is not in the ${collection.name} collection.`);
    }
    if (tier && script.recommendation.key !== tier) {
      throw new Error(`A guide says that the tier of "${name}" is "${tier}", but it is "${script.recommendation.key}".`);
    }
    return script;
  });
}

/*
 * The category at the end of a path of names, for example
 * ['Disable OS data collection', 'Disable cloud sync']. Use collectScripts() for all its scripts.
 */
export function findCategory(collection, path) {
  return path.reduce((parent, name) => {
    const category = parent.subCategories.find((candidate) => candidate.name === name);
    if (!category) {
      throw new Error(`A guide lists the category "${path.join(' > ')}", but "${name}" is not in the ${collection.name} collection.`);
    }
    return category;
  }, { subCategories: collection.categories });
}

/* The same, but throws when Standard or Strict selects a script of the category. */
function findOptInCategory(collection, path) {
  const category = findCategory(collection, path);
  const presetScript = collectScripts(category)
    .find((script) => script.recommendation.key !== 'none');
  if (presetScript) {
    throw new Error(`A guide says that "${path.join(' > ')}" is opt-in, but a preset selects "${presetScript.name}".`);
  }
  return category;
}

/*
 * Opens the builder at a search. The words must be in the name of a tweak or category: a match in
 * the documentation alone would open a list that does not show why it is there. Prefer a full name.
 * A single word also finds tweaks that only mention it, such as those that delete data.
 */
export function renderBuilderLink(collection, search, text, cssClass = '') {
  const names = collection.categories.flatMap((category) => collectNames(category));
  if (!names.some((name) => name.toLowerCase().includes(search.toLowerCase()))) {
    throw new Error(`A guide links to a search for "${search}", which finds nothing in the ${collection.name} collection.`);
  }
  return `<a${cssClass ? ` class="${cssClass}"` : ''} href="/?os=${collection.slug}&amp;search=${encodeURIComponent(search)}">${text}</a>`;
}

function collectNames(category) {
  return [
    category.name,
    ...category.scripts.map((script) => script.name),
    ...category.subCategories.flatMap((subCategory) => collectNames(subCategory)),
  ];
}

/* Links to a category on the catalog page, which gives its headings these ids. */
function renderCatalogLink(collection, path, text = escapeHtml(path.at(-1))) {
  findCategory(collection, path);
  return `<a href="/${collection.slug}/#${slugify(path.join(' '))}">${text}</a>`;
}

/* 'Disable location (breaks Wi-Fi lists)' has the effect 'breaks Wi-Fi lists'. */
function findSideEffect(script) {
  const match = /^(.+) \(((?:breaks|may break|stops) .+|.+ may stop working)\)$/.exec(script.name);
  return match ? { tweak: match[1], effect: match[2] } : undefined;
}

/* 'Remove "Dev Home" app (discontinued)' is about 'Dev Home (discontinued)'. */
export function getAppName(tweakName) {
  return tweakName
    .replace(/^(?:Remove|Disable) (?:insecure )?/, '')
    .replaceAll('"', '')
    .replace(/ app(?=$| \()/, '');
}

function renderAppNames(scripts) {
  return `
    <ul class="names">
      ${scripts.map((script) => `<li>${escapeHtml(getAppName(script.name))}</li>`).join('')}
    </ul>`;
}

/*
 * `rows` holds HTML. The first cell of a row is its heading. A table of two columns or of numbers
 * fits on a phone. A wider one puts the cells of a row below each other there, each after its
 * column heading.
 */
function renderTable(label, headings, rows) {
  const isNarrow = headings.length === 2
    || rows.every(([, ...cells]) => cells.every((cell) => typeof cell === 'number'));
  const renderCell = (cell, index) => (isNarrow
    ? `<td>${cell}</td>`
    : `<td data-label="${headings[index + 1]}">${cell}</td>`);
  return `
    <div class="table table--${isNarrow ? 'narrow' : 'stacked'}" role="region" aria-label="${label}" tabindex="0">
      <table>
        <thead><tr>${headings.map((heading) => `<th scope="col">${heading}</th>`).join('')}</tr></thead>
        <tbody>
          ${rows.map(([first, ...cells]) => `<tr><th scope="row">${first}</th>${cells.map(renderCell).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function renderSources(sources) {
  return `
    <h2>Sources</h2>
    <ul>
      ${sources.map(([url, title]) => `<li><a href="${url}" rel="noopener">${title}</a></li>`).join('')}
    </ul>`;
}

/* The end of every Windows guide. */
function renderClosingNote(collection, guidePath) {
  return `
    <div class="note">
      <b>Before you run anything.</b> Create a restore point, read the script, and start with the
      Standard preset. Download scripts only from debloat.net. This site never asks you to paste a
      command that downloads and runs something you have not seen.
    </div>
    <p>
      Other guides: ${renderGuideLinks(GUIDES.filter((guide) => guide.path !== guidePath))}.
      The full index: <a href="/${collection.slug}/">all ${collection.totalScripts} ${collection.name} tweaks</a>.
    </p>
    <a class="cta" href="/?os=${collection.slug}">Build a ${collection.name} script &rarr;</a>`;
}

const CHANGELOG_URL = 'https://github.com/Turtlecute33/Debloat.net/blob/master/CHANGELOG.md';

const MICROSOFT = {
  diagnosticDataSettings: [
    'https://learn.microsoft.com/en-us/windows/privacy/configure-windows-diagnostic-data-in-your-organization',
    'Microsoft: Configure Windows diagnostic data in your organization',
  ],
  diagnosticDataPrivacy: [
    'https://support.microsoft.com/en-us/windows/privacy/diagnostics-feedback-and-privacy-in-windows',
    'Microsoft: Diagnostics, feedback, and privacy in Windows',
  ],
  smartAppControl: [
    'https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions',
    'Microsoft: Smart App Control frequently asked questions',
  ],
  inboxAppRemoval: [
    'https://learn.microsoft.com/en-us/windows/configuration/policy-based-inbox-app-removal/policy-based-inbox-app-removal',
    'Microsoft: Policy-based in-box app removal',
  ],
};

/*
 * The upstream release and the tests repeat facts from outside the collection. The tests are the
 * ones CHANGELOG.md records, so read it again before you change them or the version next to them.
 */
function renderDebloatGuide(collection) {
  const presetSizes = collection.recommendationCounts;
  const bloatware = findCategory(collection, ['Remove bloatware']);
  const presetBloatware = collectScripts(bloatware)
    .filter((script) => script.recommendation.key !== 'none');
  const strictSideEffects = collection.categories
    .flatMap((category) => collectScripts(category))
    .filter((script) => script.recommendation.key === 'strict')
    .map((script) => findSideEffect(script))
    .filter((sideEffect) => sideEffect !== undefined);
  const securityTradeOffs = findOptInCategory(collection, ['Privacy over security']);
  /* What the text below says about the presets. */
  findScripts(collection, [
    'Disable ad customization with Advertising ID',
    'Disable automatic installation of suggested apps',
    'Disable Start menu suggestions',
    'Disable lock screen tips and advertisements',
    'Disable web results in Windows Search',
    'Disable diagnostic and usage telemetry',
    'Disable app access to your contacts',
    'Disable app access to calendar',
    'Disable app access to email',
    'Disable app access to messaging (SMS / MMS)',
    'Disable app access to "Pictures" folder',
    'Disable app access to paired Bluetooth devices',
    'Block Windows crash report hosts',
    'Disable "Telnet Client" feature',
    'Disable "TFTP Client" feature',
    'Enable security against PowerShell 2.0 downgrade attacks',
  ], 'standard');
  findScripts(collection, [
    'Block Windows error reporting hosts (Microsoft Defender may report a threat)',
  ], 'strict');
  findScripts(collection, [
    'Request removal of the Microsoft Copilot app',
  ], 'none');
  findOptInCategory(collection, ['Privacy cleanup']);
  const [clearVolumeBackups] = findScripts(collection, [
    'Clear volume backups (deletes all System Restore and point-in-time restore points)',
  ], 'none');
  findOptInCategory(collection, ['Remove bloatware', 'Remove Windows apps']);
  findOptInCategory(collection, ['Remove bloatware', 'Remove OneDrive']);
  return `
    <p class="lede">
      To debloat Windows 11, open <a href="/?os=windows">debloat.net</a>, select Windows, choose the
      tweaks you want, read the script it builds, then download it and run it as administrator.
      Debloating has three parts: removing preinstalled apps, turning off ads and suggestions, and
      cutting what Windows sends to Microsoft.
    </p>
    <a class="cta" href="/?os=windows">Build a Windows script &rarr;</a>

    <h2 id="steps">In five steps</h2>
    <ol>
      <li>
        <b>Create a restore point.</b> Search for <b>Create a restore point</b> in the Start menu and
        select <b>Create</b>. Windows ships with system protection off, so you may have to turn it
        on under <b>Configure</b> first.
      </li>
      <li>
        <b>Choose a preset.</b> Open <a href="/?os=windows">debloat.net</a> and select
        <b>Standard</b>. It selects ${presetSizes.standard} of ${collection.totalScripts} tweaks.
      </li>
      <li>
        <b>Add the apps you never use.</b> Neither Standard nor Strict uninstalls apps. Select them under
        ${renderBuilderLink(collection, 'Remove Windows apps', 'Remove Windows apps')}.
      </li>
      <li>
        <b>Read the script.</b> The script on screen is the file that you download.
      </li>
      <li>
        <b>Run it.</b> Download the <code>.bat</code> file, open it and accept the administrator
        prompt. Restart when it is done.
      </li>
    </ol>
    <p>
      Your browser, Defender or SmartScreen may warn about the file, because it is a new script that
      changes system settings. Continue only if you downloaded it from debloat.net and read it. If
      Smart App Control is on, Windows blocks <code>.bat</code> files from the internet, and you
      cannot allow a single file.
    </p>
    <p>
      Administrator protection is off by default. When it is on, the script runs in a separate
      administrator account, so it does not change the settings of your own account. The script
      warns you first.
    </p>

    <h2>What the presets change</h2>
    ${renderTable('Tweaks per category and preset', ['Category', 'Tweaks', 'Standard', 'Strict adds', 'Opt-in'], collection.categories.map((category) => {
    const scripts = collectScripts(category);
    const count = (tier) => scripts.filter((script) => script.recommendation.key === tier).length;
    return [renderCatalogLink(collection, [category.name]), scripts.length, count('standard'), count('strict'), count('none')];
  }))}
    <p>
      <b>Standard</b> is for a normal home PC. It turns off the advertising ID, suggested apps, Start
      menu suggestions, lock screen ads, web results in Windows Search and optional diagnostic data.
      It stops Store apps from using your contacts, calendar, email, messages, Pictures folder and
      Bluetooth devices, so an app that needs them can lose functions. It blocks the servers for
      Windows crash reports. It also turns off three old optional features, if
      your Windows still has them: Telnet Client, TFTP Client and PowerShell 2.0.
    </p>
    <p>
      <b>Strict</b> selects all of Standard and ${presetSizes.strict} more tweaks.
    </p>
    <p>
      Neither of them deletes your files or browser data, uninstalls apps, turns off Windows
      Update or weakens Microsoft Defender. All ${countScripts(securityTradeOffs)} tweaks in
      ${renderCatalogLink(collection, ['Privacy over security'])} are opt-in, and only the
      <b>All</b> preset selects them. Do not use <b>All</b> on a PC you need: it weakens security and
      deletes data, restore points included.
    </p>
    <h3>Under Remove bloatware</h3>
    <p>
      The two presets select ${presetBloatware.length} of the ${countScripts(bloatware)} tweaks in
      ${renderCatalogLink(collection, ['Remove bloatware'])}. None of them uninstalls an app. The tag
      Recommended marks a tweak of Standard, and Strict includes those too.
    </p>
    ${renderScriptList(presetBloatware)}

    <h2>What stops working with Strict</h2>
    <p>
      Use Strict only if you can do without these functions. The table lists the
      ${strictSideEffects.length} tweaks of Strict whose names say that something breaks or stops.
      Others remove or hide smaller things, such as AI tools in browsers. You can clear single tweaks
      after you select the preset.
    </p>
    ${renderTable('Side effects of the Strict preset', ['Tweak', 'Side effect'], strictSideEffects.map(({ tweak, effect }) => [escapeHtml(tweak), escapeHtml(effect)]))}

    <h2>Which apps to remove</h2>
    <p>
      Some preinstalled apps are safe to remove, some cannot be installed again, and some hold up
      other parts of Windows. The <a href="/windows-11-bloatware-list/">Windows 11 bloatware list</a>
      sorts them.
    </p>

    <h2>What debloating will not do</h2>
    <p>
      We have not measured whether it makes a PC or a game faster, so we do not promise it. It does
      not make Windows anonymous either: Home and Pro always send required diagnostic data. See
      <a href="/disable-windows-11-telemetry/">what you can and cannot turn off</a>.
    </p>

    <h2 id="undo">How to undo it</h2>
    <p>
      Most tweaks have a <b>Revert</b> switch. Select the same tweaks, turn it on and run the new
      script.
    </p>
    <ul>
      <li>
        Revert sets the Windows default, not the state from before you ran the script. If you had
        changed one of these settings yourself, set it again.
      </li>
      <li>
        Revert installs a removed app again if its files are still on the PC. If not, get it from the
        Microsoft Store, if Microsoft still offers it.
      </li>
      <li>
        The ${renderCatalogLink(collection, ['Privacy cleanup'])} tweaks delete data. You cannot undo
        them. Standard and Strict select none of them. One of them,
        ${renderBuilderLink(collection, clearVolumeBackups.name, 'Clear volume backups')}, deletes all
        restore points, also the one you made in step 1.
      </li>
    </ul>
    <p>
      If a revert is not enough, System Restore puts back system files, registry settings and
      installed programs. It does not touch your personal files.
    </p>

    <h2 id="tests">What was tested, and what was not</h2>
    <p>The <a href="${CHANGELOG_URL}" rel="noopener">changelog</a> records these tests of the Windows scripts:</p>
    <ul>
      <li>
        <b>Version 0.18.1:</b> every script was applied twice and reverted twice on GitHub's test
        machines with Windows 11 25H2 (Arm) and Windows Server 2025 (x64). The registry keys it names,
        every service, every scheduled task and the hosts file were recorded before and after.
      </li>
      <li>
        <b>Version 0.18.2:</b> the whole Strict preset of 0.18.1, 295 scripts, ran on an Italian
        Windows 11 Pro (x64). One script printed an error, and 0.18.2 fixes it.
      </li>
      <li>
        <b>Version 0.18.3:</b> the scripts changed in that version were applied twice and reverted
        twice on GitHub's test machines.
      </li>
      <li>
        <b>Version 0.19.0:</b> every script ran again in the same way as for 0.18.1, on the same two
        kinds of machines. On Windows Server, eight optional Windows features, such as the OpenSSH
        client and PowerShell ISE, did not finish reinstalling within the ten minutes each step got.
      </li>
    </ul>
    <p>
      It records no test on Windows 11 26H2 or on the Home edition, and no speed measurement. On
      Windows 11 for x64 processors, only the Strict preset was run as a whole. Tweaks added or
      changed after 0.19.0 are not part of these tests.
    </p>

    <h2>How debloat.net differs from privacy.sexy</h2>
    <p>
      debloat.net is an independent fork of privacy.sexy, whose last release is from March 2025. The
      fork updates the scripts and removes outdated or risky advice. It runs only in the browser, so
      there is no app to install. It is not affiliated with the original project or its author. The
      <a href="/privacy-sexy-alternatives/">comparison page</a> lists the differences and other
      debloat tools.
    </p>

    ${renderClosingNote(collection, '/debloat-windows-11/')}
    ${renderSources([
    ['https://support.microsoft.com/en-us/windows/experience/backup-recovery/system-protection', 'Microsoft: System Protection'],
    ['https://support.microsoft.com/en-us/windows/experience/backup-recovery/system-restore', 'Microsoft: System Restore'],
    MICROSOFT.smartAppControl,
    ['https://www.bleepingcomputer.com/news/microsoft/windows-11-smart-app-control-blocks-files-used-to-push-malware/', 'BleepingComputer: file types that Smart App Control blocks'],
    ['https://learn.microsoft.com/en-us/windows/security/application-security/application-control/administrator-protection/', 'Microsoft: Administrator protection'],
    MICROSOFT.diagnosticDataSettings,
    ['https://github.com/undergroundwires/privacy.sexy/releases', 'privacy.sexy: releases'],
  ])}`;
}

const TELEMETRY_CATEGORIES = [
  ['Disable OS data collection', 'Disable Windows telemetry and data collection'],
  ['Disable OS data collection', 'Disable Customer Experience Improvement Program'],
  ['Disable OS data collection', 'Disable Application Experience data collection'],
  ['Block tracking hosts'],
];

const PRESETS_BY_TIER = {
  standard: 'in the Standard and Strict presets',
  strict: 'in the Strict preset',
  none: 'opt-in',
};

function renderTelemetryGuide(collection) {
  const [policy, crashHosts] = findScripts(collection, [
    'Disable diagnostic and usage telemetry',
    'Block Windows crash report hosts',
  ], 'standard');
  const [errorHosts] = findScripts(collection, [
    'Block Windows error reporting hosts (Microsoft Defender may report a threat)',
  ], 'strict');
  const [diagTrack, compatTelRunner] = findScripts(collection, [
    'Disable "Connected User Experiences and Telemetry" (`DiagTrack`) service',
    'Disable telemetry collector and sender process (`CompatTelRunner.exe`)',
  ], 'none');
  const [telemetryHosts] = findScripts(collection, [
    'Block telemetry and user experience hosts (may break saving Office documents to the cloud)',
  ]);
  return `
    <p class="lede">
      You can turn off optional diagnostic data in Windows 11, but Home and Pro always send required
      data. Microsoft supports "diagnostic data off" only on Enterprise, Education and Server
      editions, whatever a guide or a tool tells you.
    </p>
    ${renderBuilderLink(collection, 'Disable Windows telemetry and data collection', 'Show the Windows telemetry tweaks &rarr;', 'cta')}

    <h2>What each method stops</h2>
    ${renderTable('Ways to limit Windows telemetry', ['Method', 'What it does', 'Limits and side effects', 'Preset'], [
    [
      'Settings &gt; Privacy &amp; security &gt; Diagnostics &amp; feedback',
      'Stops optional diagnostic data',
      'Required data is still sent',
      'None: change it in Settings',
    ],
    [
      '<code>AllowTelemetry</code> policy',
      'Sets the lowest level your edition allows and locks the switch in Settings',
      'On Home and Pro, 0 (off) counts as 1 (required)',
      renderTierTag(policy),
    ],
    [
      'Block the crash report servers in the hosts file',
      'Stops Windows from sending crash reports to these servers',
      'Other diagnostic data is still sent',
      renderTierTag(crashHosts),
    ],
    [
      'Block the error report servers in the hosts file',
      'Stops Windows from sending error reports to these servers',
      '<a href="#hosts-file">Defender may report the hosts file</a> and reset it',
      renderTierTag(errorHosts),
    ],
    [
      'Block the telemetry servers in the hosts file',
      'Stops connections to the listed servers',
      'Servers that are not on the list still get data. It can break saving Office documents to the cloud',
      renderTierTag(telemetryHosts),
    ],
    [
      'Disable the <code>DiagTrack</code> service',
      'Stops the Windows service that handles diagnostic data events',
      'Crash reports come from another part of Windows, Windows Error Reporting',
      renderTierTag(diagTrack),
    ],
    [
      'Disable <code>CompatTelRunner.exe</code>',
      'Stops the daily compatibility check of your PC',
      'Windows Update can stop offering new Windows versions',
      renderTierTag(compatTelRunner),
    ],
  ])}
    <p>
      The Standard preset selects the tweaks tagged Recommended. Strict selects them too, and those
      tagged Strict.
    </p>

    <h2>What Windows collects</h2>
    <p>
      Required data covers the device, its settings and whether it works properly. Optional data adds
      details such as websites you browse, how you use apps, and enhanced error reports. After a
      crash it can include the memory of the PC, with parts of a file you had open.
    </p>

    <h2>Turn off telemetry in four steps</h2>
    <ol>
      <li>
        Open <b>Settings &gt; Privacy &amp; security &gt; Diagnostics &amp; feedback</b> and turn off
        optional diagnostic data. <b>Delete diagnostic data</b> on the same page deletes the data of
        this device. It does not stop new data. If you use Smart App Control, read
        <a href="#smart-app-control">the note about it</a> first.
      </li>
      <li>
        Open <b>Settings &gt; Privacy &amp; security &gt; Personalized offers</b> and turn it off.
        Older builds call it <b>Tailored experiences</b> and show it under Diagnostics &amp; feedback.
      </li>
      <li>
        Open <a href="/?os=windows">debloat.net</a> and select <b>Standard</b>. It sets the policy, so
        the switch stays off, and it blocks the crash report servers.
      </li>
      <li>
        Read the script, run it and restart. The <a href="/debloat-windows-11/#steps">debloat guide</a>
        has the details.
      </li>
    </ol>

    <h2>CompatTelRunner.exe and DiagTrack are opt-in</h2>
    <p>
      Neither Standard nor Strict selects these two. You can add them yourself.
    </p>
    <p>
      <b>${renderBuilderLink(collection, 'Disable telemetry collector and sender process', 'CompatTelRunner.exe')}.</b> Windows runs it
      daily as the task Microsoft Compatibility Appraiser. Microsoft tells you to run that task to
      refresh the Windows 11 check in Windows Update. If you block it, Windows Update can stop
      offering new Windows versions. Security updates then end when your version runs out of support,
      unless you install the next one yourself. For Windows 11 24H2 Home and Pro, that was on
      13 October 2026.
    </p>
    <p>
      <b>${renderBuilderLink(collection, 'Disable "Connected User Experiences and Telemetry"', 'DiagTrack')}.</b> This is the service
      Connected User Experiences and Telemetry. It handles diagnostic data events and logs. Microsoft
      documents the setting and the policy as the controls for this data, and Standard uses the
      policy. Disabling the service is there if you want it. Reverting sets it to start
      automatically, which is the Windows default.
    </p>

    <h2>If Office stops saving to the cloud</h2>
    <p>
      The tweak ${renderBuilderLink(collection, 'Block telemetry and user experience hosts', 'Block telemetry and user experience hosts')}
      is ${PRESETS_BY_TIER[telemetryHosts.recommendation.key]}. One of the servers it blocks,
      <code>self.events.data.microsoft.com</code>, is also on Microsoft's list for Office. Microsoft
      says that without those servers users cannot save documents to the cloud or see their recent
      documents. If that happens, revert this tweak.
    </p>

    <h2 id="hosts-file">If Defender reports the hosts file</h2>
    <p>
      In 2020 Microsoft Defender began to report a hosts file that blocks Microsoft's telemetry
      servers, under the name <code>SettingsModifier:Win32/HostsFileHijack</code>. Defender may clean
      it automatically. Windows then gets its default hosts file back, without the blocks and without
      entries that you added yourself. If you allow it, Defender may also miss a harmful change to that
      file later. The tweak
      ${renderBuilderLink(collection, errorHosts.name, escapeHtml(errorHosts.name))} blocks one of
      the servers from that report and is ${PRESETS_BY_TIER[errorHosts.recommendation.key]}, so clear
      it if you do not want this alert. Other tweaks that block hosts may cause it too.
    </p>

    <h2 id="smart-app-control">If you use Smart App Control</h2>
    <p>
      Microsoft lists turned-off optional diagnostic data among the reasons why Smart App Control can
      be off. If you rely on it, check it in the Windows Security app after you change this setting.
      Microsoft says that recent Windows updates let you turn it on again there. Without them you have
      to reset the PC or install Windows again.
    </p>

    <h2>See what Windows sends</h2>
    <p>
      Under <b>Settings &gt; Privacy &amp; security &gt; Diagnostics &amp; feedback</b>, turn on
      <b>View diagnostic data</b> and open the Diagnostic Data Viewer. It shows only the data that is
      available while it runs, not the history, so open it before and after you run the script.
    </p>

    <h2>The tweaks for Windows telemetry and tracking servers</h2>
    <p>
      These are all tweaks of four categories. Apps on your PC send data of their own. The tweaks for
      Office, Edge, Chrome, Firefox, Visual Studio and others are under
      ${renderCatalogLink(collection, ['Configure programs'])}.
    </p>
    ${TELEMETRY_CATEGORIES.map((path) => `
    <h3>${renderCatalogLink(collection, path)}</h3>
    ${renderScriptList(collectScripts(findCategory(collection, path)))}`).join('')}

    ${renderClosingNote(collection, '/disable-windows-11-telemetry/')}
    ${renderSources([
    MICROSOFT.diagnosticDataSettings,
    MICROSOFT.diagnosticDataPrivacy,
    ['https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-system#allowtelemetry', 'Microsoft: AllowTelemetry policy'],
    ['https://support.microsoft.com/en-us/windows/privacy/privacy-settings-for-recommendations-offers-in-windows-11', 'Microsoft: Privacy settings for recommendations and offers'],
    ['https://learn.microsoft.com/en-us/windows/privacy/manage-windows-11-endpoints', 'Microsoft: Connection endpoints for Windows 11 Enterprise'],
    ['https://web.archive.org/web/20230929124611/https://learn.microsoft.com/en-us/troubleshoot/mem/configmgr/update-management/high-network-bandwidth-usage', 'Microsoft (archived): the daily run of CompatTelRunner.exe'],
    ['https://support.microsoft.com/en-us/windows/experience/compatibility/check-if-a-device-meets-windows-11-system-requirements-after-changing-device-hardware', 'Microsoft: Refresh the Windows 11 check of a device'],
    ['https://learn.microsoft.com/en-us/windows/release-health/status-windows-11-24h2', 'Microsoft: Status of Windows 11 24H2'],
    ['https://www.bleepingcomputer.com/news/microsoft/windows-10-hosts-file-blocking-telemetry-is-now-flagged-as-a-risk/', 'BleepingComputer: Defender reports hosts files that block telemetry'],
    MICROSOFT.smartAppControl,
  ])}`;
}

/* Finds every AI tweak by its name, so a new one appears in the guide without a change here. */
const AI_TWEAK_NAME = /\b(?:AI|Copilot|Recall|Click to Do|Gemini)\b/;

function renderRecallGuide(collection) {
  findScripts(collection, [
    'Disable Recall (removes the component and deletes saved snapshots)',
    'Remove "Microsoft Copilot" app (former consumer app)',
    'Remove "Microsoft Copilot" app (formerly Microsoft 365 Copilot and Office)',
  ], 'none');
  const [clickToDo, copilotRequest] = findScripts(collection, [
    'Disable Click to Do',
    'Request removal of the Microsoft Copilot app',
  ]);
  const groups = collection.categories
    .map((category) => ({
      category,
      scripts: collectScripts(category).filter((script) => AI_TWEAK_NAME.test(script.name)),
    }))
    .filter(({ scripts }) => scripts.length > 0);
  const total = groups.reduce((sum, { scripts }) => sum + scripts.length, 0);
  return `
    <p class="lede">
      To remove Recall, clear it in <b>Turn Windows features on or off</b>; to remove Copilot,
      uninstall it under <b>Settings &gt; Apps &gt; Installed apps</b>. Recall exists only on
      Copilot+ PCs and saves nothing until you opt in, so other PCs need only the second step.
    </p>
    ${renderBuilderLink(collection, 'Remove "Microsoft Copilot" app', 'Show the Copilot app tweaks &rarr;', 'cta')}

    <h2>Is Recall on your PC?</h2>
    <p>
      Only a Copilot+ PC can have it. Look under <b>Settings &gt; Privacy &amp; security &gt; Recall
      &amp; snapshots</b>: <b>Save snapshots</b> shows if it is on. Each user of the PC has to opt in
      separately. Microsoft says that snapshots are encrypted, stay on the device and are not sent to
      Microsoft.
    </p>

    <h2 id="recall">Turn off or remove Recall</h2>
    <ol>
      <li>
        <b>Stop it.</b> Under <b>Recall &amp; snapshots</b>, turn off <b>Save snapshots</b> and delete
        the snapshots you have. You cannot bring them back.
      </li>
      <li>
        <b>Remove it.</b> Search for <b>Turn Windows features on or off</b> in the Start menu, clear
        <b>Recall</b> and restart.
      </li>
      <li>
        <b>Keep it away by policy.</b> The tweak ${renderBuilderLink(collection, 'Disable Recall', 'Disable Recall')}
        sets the two policies <code>AllowRecallEnablement=0</code> and
        <code>DisableAIDataAnalysis=1</code>. Windows then removes Recall and deletes the saved
        snapshots. Because it deletes data, this tweak is opt-in: Standard and Strict do not select it.
      </li>
    </ol>

    <h2>Turn off Click to Do</h2>
    <p>
      Click to Do is another feature of Copilot+ PCs, and it is on by default. When you open it, it
      takes a screenshot and analyzes it on the PC. Some actions, such as <b>Search the web</b>, send
      the text or image you selected to Bing. You cannot remove it, but you can turn it off under
      <b>Settings &gt; Privacy &amp; security &gt; Click to Do</b>.
    </p>
    <p>
      The tweak ${renderBuilderLink(collection, clickToDo.name, escapeHtml(clickToDo.name))} sets
      Microsoft's policy for it and is ${PRESETS_BY_TIER[clickToDo.recommendation.key]}. The policy
      does not change Click to Do inside Recall.
    </p>

    <h2 id="copilot">Remove Copilot</h2>
    <p>Two apps have had the name Microsoft Copilot, and a PC can have both:</p>
    <ul>
      <li>
        the <b>older Copilot app</b> (package <code>Microsoft.Copilot</code>), which Windows updates
        have installed since autumn 2024;
      </li>
      <li>
        the <b>former Microsoft 365 app</b> (package <code>Microsoft.MicrosoftOfficeHub</code>), before
        that called Office. It got the name Microsoft Copilot in autumn 2026. It is also a start page
        for your Office documents, so keep it if you use it for that.
      </li>
    </ul>
    <p>
      To uninstall either one, open <b>Settings &gt; Apps &gt; Installed apps</b>, select the three
      dots next to it and then <b>Uninstall</b>. To do it with a script, use the two
      ${renderBuilderLink(collection, 'Remove "Microsoft Copilot" app', 'Remove "Microsoft Copilot" app')}
      tweaks. Both are ${PRESETS_BY_TIER.none}. The tweak for the former Microsoft 365 app removes
      only versions before 150. Uninstall later versions in Settings: according to Microsoft,
      removing their package only hides the app from Start and Search.
    </p>
    <h3>The Copilot removal policy only asks</h3>
    <p>
      The tweak ${renderBuilderLink(collection, copilotRequest.name, escapeHtml(copilotRequest.name))}
      is ${PRESETS_BY_TIER[copilotRequest.recommendation.key]}. It sets a Microsoft policy for the
      older app, and Windows removes that app only if all three are true:
    </p>
    <ul>
      <li>both apps are installed;</li>
      <li>you did not install the older app yourself;</li>
      <li>nobody opened it in the last 28 days.</li>
    </ul>
    <h3>The old TurnOffWindowsCopilot policy</h3>
    <p>
      <code>TurnOffWindowsCopilot</code> is not in the catalog. Microsoft calls it a legacy policy that
      will soon be deprecated, and points administrators to AppLocker instead.
    </p>
    <h3>Copilot in Edge</h3>
    <p>
      Copilot in Edge is separate from the apps. The tweaks for it, listed below, set Edge policies.
      Microsoft's pages say that the policies for the Edge sidebar, Copilot on the new tab page and
      Copilot browsing actions do not apply to a profile that is signed in with a Microsoft account.
      Since Edge 141, the sidebar policy does not hide the Copilot button in the toolbar either. To
      hide it, open <b>Settings &gt; Appearance &gt; Copilot and Sidebar</b> in Edge and turn off
      <b>Show Copilot button on the toolbar</b>.
    </p>

    <h2>On Windows 11 Home</h2>
    <p>
      Microsoft's page on the policies for Recall, Click to Do and Copilot removal does not list Home,
      so do not count on those tweaks there. Use the switches in Settings, <b>Turn Windows features on
      or off</b>, and the uninstall button or the two app removal tweaks. On the editions it does
      list, the Recall policies need Windows 11 24H2, build 26100.3915 or later. For Copilot removal
      the page contradicts itself about Pro: the table leaves Pro out, the text includes it.
    </p>

    <h2>Every AI tweak in the catalog</h2>
    <p>
      These ${total} tweaks turn off or remove an AI feature of Windows, Office or a browser.
    </p>
    ${groups.map(({ category, scripts }) => `
    <h3>${renderCatalogLink(collection, [category.name])}</h3>
    ${renderScriptList(scripts)}`).join('')}

    <h2>How to undo it</h2>
    <p>
      <b>Revert</b> deletes the policies. Restart after it. To use Recall again, select it in <b>Turn
      Windows features on or off</b> and opt in again. Click to Do is on again, unless you also turned
      it off in Settings. Copilot is in the Microsoft Store. Deleted snapshots are gone.
      <a href="/debloat-windows-11/#undo">More about Revert</a>.
    </p>

    ${renderClosingNote(collection, '/disable-recall-and-copilot/')}
    ${renderSources([
    ['https://support.microsoft.com/en-us/windows/privacy/privacy-and-control-over-your-recall-experience', 'Microsoft: Privacy and control over your Recall experience'],
    ['https://learn.microsoft.com/en-us/windows/client-management/manage-recall', 'Microsoft: Manage Recall'],
    ['https://support.microsoft.com/en-us/windows/ai/ai-features/click-to-do-do-more-with-what-s-on-your-screen', 'Microsoft: Click to Do'],
    ['https://learn.microsoft.com/en-us/windows/client-management/manage-click-to-do', 'Microsoft: Manage Click to Do'],
    ['https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-windowsai', 'Microsoft: Windows AI policies'],
    ['https://learn.microsoft.com/en-us/windows/client-management/deploy-unified-copilot-app', 'Microsoft: Deploy the unified Microsoft Copilot app'],
    ['https://learn.microsoft.com/en-us/windows/client-management/manage-windows-copilot', 'Microsoft: Windows and the Copilot app'],
    ['https://support.microsoft.com/en-us/microsoft-365-copilot/the-microsoft-365-app-transition-to-the-microsoft-365-copilot-app', 'Microsoft: The Microsoft 365 app becomes the Microsoft Copilot app'],
    ['https://mc.merill.net/message/MC1454108', 'Microsoft 365 Message Center (archive): the new name in 2026'],
    ['https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/hubssidebarenabled', 'Microsoft: Edge sidebar policy'],
    ['https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/newtabpagebingchatenabled', 'Microsoft: Edge policy for Copilot on the new tab page'],
    ['https://learn.microsoft.com/en-us/deployedge/microsoft-edge-policies/copilotcoworktoolactionsenabled', 'Microsoft: Edge policy for Copilot browsing actions'],
    ['https://learn.microsoft.com/en-us/copilot/manage/manage-copilot-chat', 'Microsoft: Manage Copilot Chat, with the Copilot button in Edge'],
  ])}`;
}

/* Apps that no other part of Windows is known to need. Leave out any with a caution in its docs. */
const SAFE_TO_REMOVE = [
  'Remove "Microsoft Solitaire Collection" app',
  'Remove "Microsoft News" app',
  'Remove "MSN Weather" app',
  'Remove "MSN Sports" app',
  'Remove "MSN Money" app',
  'Remove "Feedback Hub" app',
  'Remove "Microsoft Tips" app',
  'Remove "Mobile Plans" app',
  'Remove "Network Speed Test" app',
  'Remove "Sway" app',
  'Remove "GroupMe" app',
  'Remove "Microsoft Messaging" app',
  'Remove "Microsoft Pay" app',
  'Remove "Cortana" app',
  'Remove "Mixed Reality Portal" app',
  'Remove "App Connector" app',
  'Remove "Candy Crush Saga" app',
  'Remove "Candy Crush Soda Saga" app',
  'Remove "Spotify - Music and Podcasts" app',
  'Remove "Twitter" app',
  'Remove "Shazam" app',
  'Remove "Flipboard" app',
  'Remove "Pandora" app',
  'Remove "iHeart: Radio, Music, Podcasts" app',
  'Remove "Duolingo - Language Lessons" app',
  'Remove "Adobe Photoshop Express" app',
  'Remove "Eclipse Manager" app',
  'Remove "Code Writer" app',
];

/* Apps that Microsoft no longer offers, and since when. */
const GONE_APPS = [
  ['Remove "Paint 3D" app', 'Left the Store on 4 November 2024. An installed copy keeps working.'],
  ['Remove "3D Viewer" app', 'Left the Store on 1 July 2026. An installed copy keeps working.'],
  ['Remove "Microsoft 3D Builder" app', 'Left the Store in July 2024.'],
  ['Remove insecure "Print 3D" app', 'Not supported and not in the Store any more.'],
  ['Remove "Windows Maps" app', 'Left the Store in July 2025. Its last update made it stop working.'],
  ['Remove "Microsoft Remote Desktop" app', 'Left the Store on 27 May 2025. The Remote Desktop Connection program of Windows is separate.'],
  ['Remove "Skype" app', 'Retired on 5 May 2025.'],
  ['Remove "Mail and Calendar" app (outdated)', 'Support ended on 31 December 2024. It cannot send or receive email any more. Export mail and events that are only on this PC before you remove it.'],
  ['Remove "Microsoft People" app', 'Support ended on 31 December 2024. Export contacts that are only on this PC before you remove it.'],
];

function renderBloatwareGuide(collection) {
  const bloatware = findCategory(collection, ['Remove bloatware']);
  /* The category also has a script that only stops an app from being installed. */
  const allApps = collectScripts(findOptInCategory(collection, ['Remove bloatware', 'Remove Windows apps']))
    .filter((script) => script.name.startsWith('Remove '));
  const [systemApps, storeApps] = ['Remove system apps', 'Remove Microsoft Store apps']
    .map((name) => collectScripts(findCategory(collection, ['Remove bloatware', 'Remove Windows apps', name])));
  const oneDrive = findOptInCategory(collection, ['Remove bloatware', 'Remove OneDrive']);
  const widgets = collectScripts(findCategory(collection, ['Remove bloatware', 'Remove Widgets']));
  const [widgetsButton] = findScripts(collection, ['Remove "Widgets" from taskbar']);
  const notCovered = ['Disable built-in Windows features', 'Remove on-demand capabilities and features']
    .flatMap((name) => collectScripts(findCategory(collection, ['Remove bloatware', name])));
  const breaking = collectScripts(bloatware)
    .filter((script) => !widgets.includes(script) && !notCovered.includes(script))
    .filter((script) => findSideEffect(script)?.effect.startsWith('breaks'));
  const otherSystemApps = systemApps.filter((script) => !breaking.includes(script));
  const safe = findScripts(collection, SAFE_TO_REMOVE, 'none');
  const gone = GONE_APPS.map(([name, reason]) => [findScripts(collection, [name], 'none')[0], reason]);
  const sorted = [
    ...safe, ...gone.map(([script]) => script), ...breaking, ...systemApps, ...storeApps,
  ];
  /* What is left, so that an app added to the catalog appears here and not under "safe". */
  const onlyIfUnused = [
    ...allApps.filter((script) => !sorted.includes(script)),
    ...findScripts(collection, ['Remove "Outlook for Windows" app', 'Remove Xbox App', 'Remove Game Bar'], 'none'),
  ];
  return `
    <p class="lede">
      You can remove apps such as Solitaire, News, Weather and Feedback Hub: we know of no part of
      Windows that needs them. Leave the Microsoft Store, App Installer and the system apps alone,
      because Windows or other apps depend on them.
    </p>
    <p>
      The lists below sort the preinstalled apps by what happens without them. Your PC has only some
      of them, and a removal tweak has nothing to remove if the app is not there. Removing an app also
      deletes the data it keeps on this PC.
    </p>
    ${renderBuilderLink(collection, 'Remove Windows apps', 'Choose apps to remove &rarr;', 'cta')}

    <h2>Safe to remove</h2>
    <p>
      Old Microsoft extras, products that ended, and apps from other companies. Microsoft itself lets
      administrators remove News, Weather, Solitaire and Feedback Hub with a policy.
    </p>
    ${renderAppNames(safe)}

    <h2>Gone: Microsoft no longer offers these</h2>
    <p>
      Microsoft says that Paint 3D and 3D Viewer were not preinstalled on Windows 11, so you find
      them mostly on PCs that came with Windows 10. Keep them if you have files that need them.
    </p>
    ${renderTable('Apps that Microsoft no longer offers', ['App', 'What happened'], gone.map(([script, reason]) => [escapeHtml(getAppName(script.name)), reason]))}

    <h2>Remove only if you do not use them</h2>
    <p>
      These do a job. Keep the image and video extensions if you open such files, and the phone apps
      if you connect a phone. Export your Clipchamp videos, save your sticky notes and back up your
      Minecraft worlds before you remove those apps.
    </p>
    ${renderAppNames(onlyIfUnused)}
    <h3>Widgets</h3>
    <p>
      The tweak ${renderBuilderLink(collection, widgetsButton.name, 'Remove "Widgets" from taskbar')}
      turns Widgets off and is ${PRESETS_BY_TIER[widgetsButton.recommendation.key]}. The other
      ${renderCatalogLink(collection, ['Remove bloatware', 'Remove Widgets'], 'Widgets tweaks')} remove
      the apps behind it. Nothing but Widgets needs them, as far as we know.
    </p>
    <h3>OneDrive: move your files first</h3>
    <p>
      If OneDrive backs up your Desktop, Documents or Pictures, turn that off before you use any
      OneDrive tweak:
    </p>
    <ol>
      <li>
        Download the files that exist only in the cloud: mark them <b>Always keep on this device</b>
        and wait until that is done. Without OneDrive they do not open.
      </li>
      <li>
        In the OneDrive settings, open <b>Sync and backup &gt; Manage backup</b>, turn the folder off
        and choose <b>Keep the files only on my PC</b>. This removes them from OneDrive, so make
        another backup first.
      </li>
    </ol>
    <p>
      The tweaks that uninstall, delete or disable OneDrive stop if one of your folders is still backed
      up. They check only the user who runs the script. All ${countScripts(oneDrive)}
      ${renderBuilderLink(collection, 'Remove OneDrive', 'OneDrive tweaks')} are ${PRESETS_BY_TIER.none}.
    </p>

    <h2>Leave these alone</h2>
    <p>
      The catalog can remove these too, but something else stops working. The table comes from the names
      of the tweaks.
    </p>
    ${renderTable('Apps and services that other parts of Windows need', ['App or service', 'Without it'], breaking.map((script) => {
    const { tweak, effect } = findSideEffect(script);
    return [escapeHtml(getAppName(tweak)), escapeHtml(effect)];
  }))}
    <p>
      <b>${storeApps.map((script) => escapeHtml(getAppName(script.name))).join(' and ')}.</b> You need
      the Store to install other apps again. Microsoft says that the only supported way to get the
      Store itself back is to reset or reinstall Windows.
    </p>
    <p>
      <b>The other system apps.</b> Microsoft counts them as part of Windows. The catalog has a tweak
      for each, for special cases: ${otherSystemApps.map((script) => escapeHtml(getAppName(script.name))).join(', ')}.
    </p>

    <h2>What this list does not cover</h2>
    <p>
      The catalog has ${countScripts(bloatware)} tweaks under
      ${renderCatalogLink(collection, ['Remove bloatware'])}. ${notCovered.length} of them are for optional
      Windows features, mostly for developers, servers and administrators, such as Hyper-V and the
      Remote Server Administration Tools (RSAT). They are not on this page, and neither are those that
      ${renderCatalogLink(collection, ['Remove bloatware', 'Remove Edge'], 'remove Microsoft Edge')} or
      turn off most ${renderCatalogLink(collection, ['Remove bloatware', 'Disable non-essential services'], 'background services')}.
      If you do not know one, leave it as it is.
    </p>

    <h2>How to remove apps</h2>
    <p>
      <b>One app:</b> right-click it in the Start menu and select <b>Uninstall</b>. Some apps do not
      offer this.
    </p>
    <p>
      <b>Several apps:</b> select them under
      ${renderBuilderLink(collection, 'Remove Windows apps', 'Remove Windows apps')}, read the script and
      run it. The presets select none of them. The steps are in
      <a href="/debloat-windows-11/#steps">the debloat guide</a>, and Copilot has
      <a href="/disable-recall-and-copilot/#copilot">a section of its own</a>.
    </p>

    <h2>How to get an app back</h2>
    <p>
      Search for it in the Microsoft Store. You can also run the same tweak with <b>Revert</b> on: it
      installs the app again if its files are still on the PC, and tells you if they are not. The data
      of the app does not come back.
    </p>

    ${renderClosingNote(collection, '/windows-11-bloatware-list/')}
    ${renderSources([
    MICROSOFT.inboxAppRemoval,
    ['https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features', 'Microsoft: Deprecated features'],
    ['https://learn.microsoft.com/en-us/windows/whats-new/deprecated-features-resources', 'Microsoft: Resources for deprecated features'],
    ['https://learn.microsoft.com/en-us/windows/whats-new/removed-features', 'Microsoft: Removed features'],
    ['https://support.microsoft.com/en-us/skype/skype-is-retiring-in-may-2025-what-you-need-to-know', 'Microsoft: Skype is retiring in May 2025'],
    ['https://support.microsoft.com/en-us/outlook/outlook-for-windows-the-future-of-mail-calendar-and-people-on-windows-11', 'Microsoft: The end of Mail, Calendar and People'],
    ['https://techcommunity.microsoft.com/blog/windows-itpro-blog/windows-app-to-replace-remote-desktop-app-for-windows/4390893', 'Microsoft: Windows App replaces the Remote Desktop app'],
    ['https://support.microsoft.com/en-us/onedrive/back-up-your-folders-with-onedrive', 'Microsoft: Back up your folders with OneDrive'],
    ['https://learn.microsoft.com/en-us/troubleshoot/windows-client/shell-experience/cannot-remove-uninstall-or-reinstall-microsoft-store-app', 'Microsoft: Removing the Microsoft Store is not supported'],
    ['https://learn.microsoft.com/en-us/windows/application-management/overview-windows-apps', 'Microsoft: Types of Windows apps'],
    ['https://support.microsoft.com/en-us/windows/apps/uninstall-or-remove-apps-and-programs-in-windows', 'Microsoft: Uninstall or remove apps'],
  ])}`;
}
