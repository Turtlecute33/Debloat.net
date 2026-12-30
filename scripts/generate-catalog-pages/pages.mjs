/*
 * Page content for the static catalog and article pages.
 *
 * Two rules govern what goes on these pages, and both come out of the SEO audit:
 *
 * 1. No upstream script documentation. Most of this fork's scripts carry documentation prose
 *    byte-identical to upstream privacy.sexy, and the upstream author already publishes that corpus
 *    as per-script pages on his own site. Republishing it here would be near-duplicate content
 *    competing against the person who wrote it. So these pages carry an index of script names plus
 *    prose written for this fork, never the catalog's `docs:` bodies.
 * 2. The recommendation verdict is the unique signal. This fork moved many scripts out of a
 *    recommendation tier and upgraded only two, which is editorial work that exists nowhere else. The
 *    per-script tag and the counts in the summary are that work, made visible.
 */
import {
  escapeHtml, renderGuideLinks, renderPage, slugify, SITE_NAME,
} from './layout.mjs';

const OS_COPY = {
  windows: {
    title: 'Windows 11 and 10 debloat and privacy scripts',
    metaTitle: 'Windows 11 debloat scripts: all {total} tweaks, with verdicts',
    description:
      'Every Windows 11 and 10 tweak on debloat.net, each marked recommended, strict or opt-in: '
      + 'telemetry, Recall, Copilot, ads, bloatware and security.',
    lede: `
      <p class="lede">
        The full index of what the Windows collection can change, grouped the way the script
        builder groups it. Every entry is a tweak you can select, read as plain commands, and
        download as one script that runs locally.
      </p>`,
    context: `
      <p>
        Windows is the largest collection here because it has the most to switch off. It covers
        diagnostic telemetry and the DiagTrack service, Recall and Click to Do, the Copilot app
        and Copilot in Edge, advertising and content recommendations, preinstalled Store apps,
        OneDrive, Xbox, Widgets, and the connectivity checks and scheduled tasks that report
        back on their own schedule. It also carries defensive hardening: DNS privacy, insecure
        cipher and protocol removal, remote administration lockdown and Meltdown/Spectre
        mitigations.
      </p>
      <div class="note">
        Not everything here is advisable, and the tags say which is which. A tweak tagged
        <b>Opt-in only</b> is deliberately excluded from both recommendation presets. The whole
        "Privacy over security" section is in that state, because turning off Defender,
        SmartScreen or automatic updates buys privacy by removing a protection. This fork moved
        a large number of upstream's recommendations into that tier rather than dropping the
        scripts, so the choice stays available and stops being a default.
      </div>`,
  },
  macos: {
    title: 'macOS privacy and hardening scripts',
    metaTitle: 'macOS privacy scripts: telemetry, Siri, Safari and firewall',
    description:
      'Stop Apple diagnostics and Siri data sharing, set up Safari for privacy and turn on the '
      + 'firewall. Each macOS tweak is marked recommended, strict or opt-in.',
    lede: `
      <p class="lede">
        The full index of what the macOS collection can change, grouped the way the script
        builder groups it. Every entry is a tweak you can select, read as plain commands, and
        download as one script that runs locally.
      </p>`,
    context: `
      <p>
        macOS ships fewer switches than Windows, and Apple removes or renames the ones it does
        ship without notice, so this collection is smaller and more conservative by design. It
        covers Apple diagnostic and usage data, Siri and its dictation and analytics surfaces,
        Safari configuration, application privacy permissions, log and cache clearing, the
        application firewall and stealth mode, guest accounts, and printer and remote sharing
        services.
      </p>
      <div class="note">
        The <b>Opt-in only</b> tag matters more here than anywhere else. Disabling File Quarantine or
        weakening Gatekeeper removes warnings and checks on downloaded code, although Gatekeeper
        cannot be turned off completely since macOS 15. Those entries exist so the option is
        documented rather than recommended. No preset
        needs System Integrity Protection turned off; the system-wide part of one opt-in Siri
        tweak does.
      </div>`,
  },
  linux: {
    title: 'Linux privacy and hardening scripts',
    metaTitle: 'Linux privacy scripts: Ubuntu telemetry, GNOME, KDE, kernel',
    description:
      'Turn off Ubuntu reports, GNOME usage statistics and KDE activity tracking, and harden the '
      + 'kernel. Every desktop Linux tweak here comes with a verdict.',
    lede: `
      <p class="lede">
        The full index of what the Linux collection can change, grouped the way the script
        builder groups it. Every entry is a tweak you can select, read as plain commands, and
        download as one script that runs locally.
      </p>`,
    context: `
      <p>
        This is a desktop Linux collection, not a server baseline. If you came looking for CIS
        or STIG remediation, an Ansible role will serve you better. What is here is the privacy
        surface of a workstation: shell and terminal history, recently-used file lists, package
        manager data for APT, Snap and Flatpak, shared caches and thumbnails, Firefox and
        Thunderbird profiles, Wine and Visual Studio Code state, and the distribution telemetry
        that Ubuntu, Debian, Arch and Zorin each collect differently: popcon, pkgstats, Apport,
        Whoopsie and the Ubuntu metrics reporter. Kernel and network hardening sysctls sit
        alongside them.
      </p>
      <div class="note">
        Distribution coverage is uneven and worth saying plainly: Debian and Ubuntu derivatives
        are covered best, Arch and Zorin partially, and Fedora and openSUSE barely at all. A
        script that targets a path your distribution does not use reports that it skipped and
        moves on.
      </div>`,
  },
};

export function renderCollectionPage(collection, guides = []) {
  const copy = OS_COPY[collection.key];
  const path = `/${collection.slug}/`;
  const createId = createUniqueIdFactory();
  const groups = collection.categories.map((category) => ({
    category,
    id: createId(category.name),
    scriptCount: countScripts(category),
  }));
  const ownGuides = guides.filter((guide) => guide.system === collection.key);
  const rail = `
    <p>${escapeHtml(collection.name)} catalog</p>
    <ol>
      ${groups.map((group) => `
        <li>
          <a href="#${group.id}">
            ${escapeHtml(group.category.name)}
            <span class="rail__count">${group.scriptCount}</span>
          </a>
        </li>`).join('')}
    </ol>`;
  /*
   * Counts and the call to action sit directly under the lede, before the explanatory prose. On a
   * phone the three intro paragraphs used to push both of them, and the index itself, two screens
   * down; the prose still ships for the reader who wants it, just after the part with the button.
   */
  const body = `
    ${copy.lede}
    <ul class="stats">
      <li><b>${collection.totalScripts}</b> tweaks</li>
      <li><b>${collection.recommendationCounts.standard}</b> recommended</li>
      <li><b>${collection.recommendationCounts.strict}</b> strict</li>
      <li><b>${collection.recommendationCounts.none}</b> opt-in only</li>
      <li><b>${groups.length}</b> top-level groups</li>
    </ul>
    <a class="cta" href="/?os=${collection.slug}">
      Build a ${escapeHtml(collection.name)} script &rarr;
    </a>
    ${ownGuides.length > 0 ? `<p>Guides: ${renderGuideLinks(ownGuides)}</p>` : ''}
    ${copy.context}
    ${groups.map((group) => renderGroup(group, createId)).join('')}`;
  return {
    path,
    title: copy.title,
    description: copy.description,
    html: renderPage({
      path,
      title: copy.metaTitle.replace('{total}', collection.totalScripts),
      description: copy.description,
      h1: copy.title,
      breadcrumb: [
        { name: SITE_NAME, path: '/' },
        { name: collection.name, path },
      ],
      guides,
      rail,
      body,
    }),
  };
}

/*
 * Ids for one page. Section names repeat between groups, so a section's id is made of its whole
 * path, and a number is added if that still clashes.
 */
function createUniqueIdFactory() {
  const usedIds = new Set();
  return (text) => {
    const slug = slugify(text);
    let id = slug;
    for (let suffix = 2; usedIds.has(id); suffix++) {
      id = `${slug}-${suffix}`;
    }
    usedIds.add(id);
    return id;
  };
}

function renderGroup(group, createId) {
  const sections = flattenCategory(group.category, []);
  return `
    <section class="group" id="${group.id}">
      <h2>${escapeHtml(group.category.name)}</h2>
      ${sections.map((section) => renderSection(section, group, createId)).join('')}
    </section>`;
}

function renderSection({ path, scripts }, group, createId) {
  const heading = path.length === 0 ? '' : `
    <h3 class="sub" id="${createId([group.category.name, ...path].join(' '))}">
      ${path.map((name, index) => (index === path.length - 1
    ? renderName(name)
    : `<span class="sub__path">${renderName(name)} &rsaquo; </span>`)).join('')}
    </h3>`;
  return `
    ${heading}
    ${renderScriptList(scripts)}`;
}

/* Names of scripts and categories are markdown. They use only inline code and bold. */
function renderName(name) {
  return escapeHtml(name)
    .replaceAll(/`([^`]+)`/g, '<code>$1</code>')
    .replaceAll(/\*\*(.+?)\*\*/g, '<b>$1</b>');
}

export function renderScriptList(scripts) {
  return `
    <ul class="items">
      ${scripts.map((script) => `
        <li>
          <span class="items__name">${renderName(script.name)}</span>
          ${renderTierTag(script)}
        </li>`).join('')}
    </ul>`;
}

export function renderTierTag(script) {
  return `<span class="tag tag--${script.recommendation.key}">${script.recommendation.label}</span>`;
}

/*
 * Depth-first walk that emits one flat list of scripts per category that has any, labelled with the
 * path that got there. The catalog nests up to five levels deep; rendering that as nested lists
 * produces a wall of indentation nobody reads, so the hierarchy becomes a breadcrumb above a flat
 * list instead.
 */
export function flattenCategory(category, ancestors) {
  const sections = [];
  if (category.scripts.length > 0) {
    sections.push({ path: ancestors, scripts: category.scripts });
  }
  category.subCategories.forEach((subCategory) => {
    sections.push(...flattenCategory(subCategory, [...ancestors, subCategory.name]));
  });
  return sections;
}

export function countScripts(category) {
  return category.scripts.length
    + category.subCategories.reduce((sum, sub) => sum + countScripts(sub), 0);
}

const ALTERNATIVES_TITLE = 'privacy.sexy alternatives and forks';
const ALTERNATIVES_DESCRIPTION = 'debloat.net, privacy.sexy, Win11Debloat, WinUtil, WinScript, '
  + 'Sophia Script and O&O ShutUp10 compared: platforms, license, undo and what each one is best at.';

/* Checked against each tool's own site and repository; update the month on the page with it. */
const COMPARED_TOOLS = [
  {
    name: 'debloat.net',
    url: '/',
    systems: 'Windows, macOS, Linux',
    howItRuns: 'Website builds a script',
    license: 'AGPL-3.0',
    undo: 'Per tweak, most tweaks',
  },
  {
    name: 'privacy.sexy',
    url: 'https://github.com/undergroundwires/privacy.sexy',
    systems: 'Windows, macOS, Linux',
    howItRuns: 'Website or desktop app; last release March 2025',
    license: 'AGPL-3.0',
    undo: 'Per tweak, most tweaks',
  },
  {
    name: 'Win11Debloat',
    url: 'https://github.com/Raphire/Win11Debloat',
    systems: 'Windows 10, 11',
    howItRuns: 'PowerShell, menu or command line',
    license: 'MIT',
    undo: 'Most changes; registry backup',
  },
  {
    name: 'WinUtil',
    url: 'https://winutil.christitus.com/',
    systems: 'Windows',
    howItRuns: 'PowerShell with a window',
    license: 'MIT',
    undo: 'Nearly every tweak',
  },
  {
    name: 'WinScript',
    url: 'https://winscript.cc/',
    systems: 'Windows',
    howItRuns: 'Website, desktop app or PowerShell command',
    license: 'GPL-3.0',
    undo: 'Restore point option, no undo per tweak',
  },
  {
    name: 'Sophia Script',
    url: 'https://github.com/farag2/Sophia-Script-for-Windows',
    systems: 'Windows 10, 11',
    howItRuns: 'PowerShell preset file',
    license: 'MIT',
    undo: 'Every tweak',
  },
  {
    name: 'O&O ShutUp10',
    url: 'https://www.oo-software.com/en/shutup10',
    systems: 'Windows 10, 11',
    howItRuns: 'Portable app (free edition)',
    license: 'Closed source, free and paid editions',
    undo: 'Undo history',
  },
];

function renderComparisonTable() {
  return `
    <div class="table" role="region" aria-label="Comparison of the tools" tabindex="0">
      <table>
        <thead>
          <tr>
            <th scope="col">Tool</th>
            <th scope="col">Systems</th>
            <th scope="col">How it runs</th>
            <th scope="col">License</th>
            <th scope="col">Undo</th>
          </tr>
        </thead>
        <tbody>
          ${COMPARED_TOOLS.map((tool) => `
          <tr>
            <th scope="row"><a href="${tool.url}"${tool.url.startsWith('/') ? '' : ' rel="noopener nofollow"'}>${escapeHtml(tool.name)}</a></th>
            <td>${tool.systems}</td>
            <td>${tool.howItRuns}</td>
            <td>${tool.license}</td>
            <td>${tool.undo}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

export function renderAlternativesPage(collections, guides = []) {
  const path = '/privacy-sexy-alternatives/';
  const total = collections.reduce((sum, collection) => sum + collection.totalScripts, 0);
  const body = `
    <p class="lede">
      If you landed here looking for privacy.sexy and found something unfamiliar, or you are
      deciding between the tools in this category, this page is an honest comparison, including
      where this one loses.
    </p>

    <h2>The tools side by side</h2>
    <p>
      Checked in December 2026 against each tool's own website and repository.
    </p>
    ${renderComparisonTable()}

    <h2>What this fork is</h2>
    <p>
      <a href="/">debloat.net</a>, also called privacy.sexy Revamped, is an
      independently maintained fork of
      <a href="https://github.com/undergroundwires/privacy.sexy" rel="noopener nofollow">undergroundwires/privacy.sexy</a>.
      It keeps the original idea: pick the
      changes you want, read the exact commands, run the script yourself. On top of that it
      updates the catalog against current vendor documentation. It carries ${total} tweaks across
      ${collections.map((collection) => `${collection.totalScripts} ${collection.name}`).join(', ')}.
    </p>
    <p>
      The upstream project's last catalog release was <b>0.13.8 on 13 March 2025</b> and its last
      commit to <code>master</code> was <b>18 April 2025</b>. It is still online and its
      repository is not archived. This fork exists to keep the catalog current past that point,
      and it is not affiliated with the original author.
    </p>
    <div class="note">
      <b>The honest version:</b> this fork is young and has a small number of contributors. If
      you want the largest community, the longest track record, or a desktop application, one of
      the tools below is a better answer than this one.
    </div>

    <h2>The alternatives, and when to pick them</h2>

    <h3>PrivacyLearn</h3>
    <p>
      <a href="https://privacylearn.com/" rel="noopener nofollow">privacylearn.com</a> is by the
      original privacy.sexy author. It is not a tool, so it is not in the table. It publishes the
      script documentation as a browsable
      reference with sources and revert notes for each tweak. <b>Pick it</b> when you want to
      understand a single setting in depth rather than generate a script. It is the better
      reference for the original documentation, because it is the original documentation.
    </p>

    <h3>O&amp;O ShutUp10</h3>
    <p>
      <a href="https://www.oo-software.com/en/shutup10" rel="noopener nofollow">O&amp;O ShutUp10</a>
      is a Windows app with a long history and a large user base. The free edition is portable;
      a paid Premium edition applies your settings again after Windows changes them.
      <b>Pick it</b> if you want a list of switches with an explanation of each setting and an undo
      history, and do not want to run a script. <b>Against it:</b> it is for Windows only, and it is
      closed source, so you cannot read the code that applies a setting.
    </p>

    <h3>Win11Debloat (Raphire)</h3>
    <p>
      <a href="https://github.com/Raphire/Win11Debloat" rel="noopener nofollow">Win11Debloat</a>
      is a widely used PowerShell script that removes preinstalled Windows apps and switches off
      the noisier Windows 10 and 11 features. It has a wiki, backs up the registry and can undo
      most changes. <b>Pick it</b> for a fast, opinionated debloat. <b>Against it:</b> it is for
      Windows only. The quick start downloads and runs the script; a zip is offered too.
    </p>

    <h3>WinUtil (Chris Titus Tech)</h3>
    <p>
      <a href="https://winutil.christitus.com/" rel="noopener nofollow">WinUtil</a> is a PowerShell
      tool with a window for tweaks, application installs, repairs and Windows Update. Its site
      documents every tweak, and nearly every tweak can be undone. <b>Pick it</b> if you want one
      tool that also installs your software and repairs a system. <b>Against it:</b> it is for
      Windows only, and its scope is much wider than privacy: it also builds Windows ISO files. The
      quick start downloads and runs the script.
    </p>

    <h3>WinScript</h3>
    <p>
      <a href="https://winscript.cc/" rel="noopener nofollow">WinScript</a> is the closest direct
      comparison: it builds a Windows script from switches, in the browser or in a desktop app.
      <b>Pick it</b> for a lighter, faster interface that can also install your apps.
      <b>Against it:</b> it is for Windows only, and there is no undo per tweak, but an optional
      restore point. Its PowerShell command also downloads and runs the tool.
    </p>

    <h3>Sophia Script</h3>
    <p>
      <a href="https://github.com/farag2/Sophia-Script-for-Windows" rel="noopener nofollow">Sophia Script</a>
      is a large, carefully maintained PowerShell module for Windows 10 and 11. Every tweak has a
      function that restores the default. <b>Pick it</b> if you are comfortable in PowerShell and
      want the most granular control available. <b>Against it:</b> you edit a preset file instead of
      using an interface. A graphical app, SophiApp 2.0, is in development.
    </p>

    <h2>How this fork differs from upstream privacy.sexy</h2>
    <p>
      The catalogs share most of their scripts, so the differences are editorial:
    </p>
    <ul>
      <li>
        <b>Recommendations were tightened.</b> A large number of scripts upstream recommended are
        now <b>Opt-in only</b> here, and only two moved the other way, into Standard: disabling sync
        provider notifications on Windows and PowerShell telemetry on Linux. Tweaks that disable
        antivirus, SmartScreen, code signing, recovery or updates are documented but never
        recommended. Strict does turn off fingerprint and face sign-in; PIN and password still work.
      </li>
      <li>
        <b>Obsolete scripts were removed or fixed.</b> Retired policy paths, tools such as
        <code>wmic</code>, and registry keys and file paths that no longer exist on supported
        Windows versions.
      </li>
      <li>
        <b>Windows AI controls were extended:</b> Click to Do, removal of the consumer Copilot
        app, and the AI features of Paint, Notepad, Office, Chrome and Firefox. The Recall tweak
        now also uses the policy that removes the component.
      </li>
      <li>
        <b>The desktop application was dropped.</b> Upstream shipped an Electron app; this fork
        is web only, so there is nothing to install and nothing to update.
      </li>
    </ul>
    <p>
      Browse what that adds up to per platform:
      ${collections.map((collection) => `<a href="/${collection.slug}/">${collection.name}</a>`).join(', ')}.
    </p>
    <a class="cta" href="/">Build a script &rarr;</a>`;
  return {
    path,
    title: ALTERNATIVES_TITLE,
    description: ALTERNATIVES_DESCRIPTION,
    html: renderPage({
      path,
      title: `privacy.sexy alternatives compared: ${COMPARED_TOOLS.length} debloat tools`,
      description: ALTERNATIVES_DESCRIPTION,
      h1: ALTERNATIVES_TITLE,
      breadcrumb: [
        { name: SITE_NAME, path: '/' },
        { name: 'Alternatives', path },
      ],
      guides,
      ogType: 'article',
      body,
    }),
  };
}

/* GitHub Pages serves this file, with the status 404, for every address that does not exist. */
export function renderNotFoundPage(collections, guides = []) {
  return renderPage({
    path: '/404.html',
    title: 'Page not found',
    description: 'There is no page at this address on debloat.net.',
    h1: 'Page not found',
    guides,
    noIndex: true,
    body: `
    <p class="lede">There is no page at this address. Try one of these:</p>
    <ul>
      <li><a href="/">Script builder</a></li>
      ${collections.map((collection) => `<li><a href="/${collection.slug}/">${collection.name} scripts</a></li>`).join('')}
      ${guides.map((guide) => `<li><a href="${guide.path}">${escapeHtml(guide.label)}</a></li>`).join('')}
    </ul>`,
  });
}
