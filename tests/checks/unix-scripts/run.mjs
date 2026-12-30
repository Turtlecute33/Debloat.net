/**
 * Description:
 *   Runs the generated macOS or Linux scripts on this machine and records what each one did. Every
 *   script is applied twice and, when it is reversible, reverted twice. Before and after each run
 *   it records settings, services, kernel parameters, packages, and the files in `/etc` and the
 *   home folder. With `--presets` it applies the full "Standard" preset, then the full "Strict" preset,
 *   checks that basic functions still work, and reverts them.
 *
 *   The scripts change system settings and delete data. Run this only on a disposable machine,
 *   such as a CI runner. It refuses to run elsewhere unless `--force` is given.
 *
 * Usage:
 *   node tests/checks/unix-scripts/run.mjs --input <directory> --output <directory> [options]
 *
 * Options:
 *   --input <directory>   Written by `generate.spec.ts`; its `macos` or `linux` folder is used.
 *   --output <directory>  Where the results are written.
 *   --shard <i>/<n>       Only every n-th script, starting at i (from 0).
 *   --only <numbers>      Only these script numbers, comma-separated.
 *   --presets             Test the presets instead of the single scripts.
 *   --force               Run outside GitHub Actions.
 *
 * Reading the result:
 *   A script fails the run if it timed out, did not run to its end, or found no browser profile although
 *   samples exist. Everything else in the summary
 *   is a lead to follow: what a script changes on a runner depends on what the image contains.
 */

import { spawnSync } from 'node:child_process';
import {
  appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { homedir, platform, userInfo } from 'node:os';
import {
  basename, dirname, join, resolve,
} from 'node:path';

const SCRIPT_TIMEOUT_IN_MS = 5 * 60 * 1000;
const PRESET_TIMEOUT_IN_MS = 30 * 60 * 1000;
// Longest a basic function may be interrupted, for example while macOS starts its firewall.
const LONGEST_INTERRUPTION_IN_MS = 60 * 1000;
const END_MARKER = 'Finished. Check the messages above';

const options = process.argv.slice(2);
const option = (name) => {
  const index = options.indexOf(name);
  return index === -1 ? undefined : options[index + 1];
};
if (process.env.GITHUB_ACTIONS !== 'true' && !options.includes('--force')) {
  console.error('This changes system settings and deletes data. Run it on a disposable machine, or pass --force.');
  process.exit(1);
}
const isMacOs = platform() === 'darwin';
const input = join(resolve(option('--input')), isMacOs ? 'macos' : 'linux');
const output = resolve(option('--output'));
const home = homedir();
mkdirSync(output, { recursive: true });

const manifest = JSON.parse(readFileSync(join(input, 'manifest.json'), 'utf8'));
console.log(`${platform()} as ${userInfo().username}, home ${home}, ${manifest.length} scripts`);
createSampleFiles();
const unstableNames = findUnstableNames();
process.exitCode = options.includes('--presets') ? runPresets() : runScripts();

function runScripts() {
  const [shard, shardCount] = (option('--shard') ?? '0/1').split('/').map(Number);
  const only = option('--only')?.split(',').map(Number).filter(Boolean) ?? [];
  const selected = manifest
    .filter((entry) => (only.length > 0 ? only.includes(entry.index) : true))
    .filter((entry) => entry.index % shardCount === shard);
  // Scripts that cannot be undone run last, so they do not alter the machine for the others.
  selected.sort((a, b) => Number(b.reversible) - Number(a.reversible) || a.index - b.index);
  const sections = {
    'did not run to its end': [],
    'wrote to the error stream when applied': [],
    'wrote to the error stream when reverted': [],
    'found no profile although samples exist': [],
    'changed nothing that is watched': [],
    'changed something again on the second apply': [],
    'changed something again on the second revert': [],
    'still different after revert': [],
  };
  for (const entry of selected) {
    createSampleFiles();
    const record = { ...entry, runs: {}, changes: {} };
    const initial = readState();
    let previous = initial;
    const code = readCode(entry);
    const phases = ['apply1', 'apply2', ...(entry.reversible ? ['revert1', 'revert2'] : [])];
    for (const phase of phases) {
      const file = `${String(entry.index).padStart(4, '0')}.${phase.slice(0, -1)}.sh`;
      const run = runFile(join(input, file), SCRIPT_TIMEOUT_IN_MS);
      const state = readState();
      record.runs[phase] = run;
      record.changes[phase] = compareStates(previous, state, code);
      previous = state;
    }
    if (entry.reversible) {
      record.changes.residual = compareStates(initial, previous, code);
    }
    appendFileSync(join(output, 'results.jsonl'), `${JSON.stringify(record)}\n`);
    addToSections(sections, record);
    console.log(`#${entry.index} ${entry.name}: ${phases.map((phase) => `${phase} ${record.runs[phase].seconds}s exit=${record.runs[phase].exitCode} changes=${record.changes[phase].length}`).join(', ')}${record.changes.residual?.length ? `, residual=${record.changes.residual.length}` : ''}`);
  }
  for (const [name, lines] of Object.entries(sections)) {
    console.log(`\n=== ${name}: ${lines.length}`);
    lines.forEach((line) => console.log(line));
  }
  const failures = [...sections['did not run to its end'], ...sections['found no profile although samples exist']];
  failures.forEach((line) => console.log(`::error::${line}`));
  return failures.length > 0 ? 1 : 0;
}

function addToSections(sections, record) {
  const title = `#${record.index} ${record.name}${record.level ? ` [${record.level}]` : ''}`;
  const excerpt = (lines, count) => lines.slice(0, count).map((line) => line.slice(0, 200)).join(' | ');
  for (const [phase, run] of Object.entries(record.runs)) {
    if (!run.finished) {
      sections['did not run to its end'].push(`${title} (${phase}, exit code ${run.exitCode})`);
    }
  }
  const add = (name, lines) => lines?.length && sections[name].push(`${title}: ${excerpt(lines, 4)}`);
  add('wrote to the error stream when applied', record.runs.apply1.errors);
  add('wrote to the error stream when reverted', record.runs.revert1?.errors);
  add('changed something again on the second apply', record.changes.apply2);
  add('changed something again on the second revert', record.changes.revert2);
  add('still different after revert', record.changes.residual);
  add('found no profile although samples exist', Object.values(record.runs)
    .flatMap((run) => [...run.output, ...run.errors])
    .filter((line) => /no (firefox|thunderbird) profile/i.test(line)));
  if (record.changes.apply1.length === 0) {
    sections['changed nothing that is watched'].push(`${title}: ${excerpt(record.runs.apply1.output.slice(-3), 3)}`);
  }
}

function runPresets() {
  const problems = [];
  const code = ['standard.apply', 'strict.apply', 'strict.revert']
    .map((step) => readFileSync(join(input, `${step}.sh`), 'utf8')).join('\n');
  const before = runChecks();
  const initial = readState();
  const record = { checks: { before }, runs: {}, changes: {} };
  console.log('Checks before any script:', before);
  for (const step of ['standard.apply', 'strict.apply', 'strict.revert']) {
    const run = runFile(join(input, `${step}.sh`), PRESET_TIMEOUT_IN_MS);
    writeFileSync(join(output, `${step}.log`), [...run.output, '--- error stream', ...run.errors].join('\n'));
    console.log(`\n=== ${step}: ${run.seconds}s, exit code ${run.exitCode}, ${run.errors.length} lines on the error stream`);
    run.errors.slice(0, 40).forEach((line) => console.log(`  ${line.slice(0, 300)}`));
    if (!run.finished) {
      problems.push(`${step} did not run to its end`);
    }
    const checks = runChecks();
    for (const [name, result] of Object.entries(checks)) {
      if (before[name] === 'ok' && result !== 'ok') {
        const seconds = waitUntilItWorks(name);
        if (seconds === undefined) {
          problems.push(`${name} stopped working after ${step}: ${result}`);
        } else {
          checks[name] = `interrupted, works again after ${seconds}s: ${result}`;
          console.log(`::warning::${name} was interrupted after ${step} and works again after ${seconds}s`);
        }
      }
    }
    record.checks[step] = checks;
    record.runs[step] = { exitCode: run.exitCode, seconds: run.seconds, finished: run.finished };
    record.changes[step] = compareStates(initial, readState(), code);
  }
  writeFileSync(join(output, 'presets.json'), JSON.stringify(record, null, 2));
  const residual = record.changes['strict.revert'];
  console.log(`\n=== Different from the start after the revert: ${residual.length}`);
  residual.forEach((line) => console.log(`  ${line}`));
  const untested = Object.keys(before).filter((name) => before[name] !== 'ok');
  if (untested.length > 0) {
    console.log(`::warning::Not tested, because it did not work before any script ran: ${untested.join('; ')}`);
  }
  problems.forEach((problem) => console.log(`::error::${problem}`));
  return problems.length > 0 ? 1 : 0;
}

function waitUntilItWorks(checkName) {
  const start = Date.now();
  while (Date.now() - start < LONGEST_INTERRUPTION_IN_MS) {
    shell('sleep 3');
    if (runChecks([checkName])[checkName] === 'ok') {
      return Math.round((Date.now() - start) / 1000);
    }
  }
  return undefined;
}

/* What no preset may break. */
function runChecks(onlyNames) {
  const commonChecks = {
    DNS: isMacOs ? 'dscacheutil -q host -a name github.com | grep -q address' : 'getent hosts github.com',
    HTTPS: 'curl --fail --silent --show-error --max-time 60 --output /dev/null https://github.com',
    'Administrator rights through sudo': 'sudo --non-interactive true',
  };
  const macOsChecks = {
    Gatekeeper: "spctl --status | grep -q 'assessments enabled'",
    'Software Update answers': 'softwareupdate --list',
    'Signed system app is accepted': 'codesign --verify /System/Applications/Calculator.app',
    'Preferences can be written': 'defaults write debloat.net.check key -bool true && defaults delete debloat.net.check',
    'Safari is installed': 'test -d /Applications/Safari.app || test -d /System/Volumes/Preboot/Cryptexes/App/System/Applications/Safari.app',
  };
  const linuxChecks = {
    'Package manager': 'if command -v apt-get; then sudo apt-get update; elif command -v dnf; then sudo dnf --refresh --assumeyes makecache; elif command -v pacman; then sudo pacman -Sy --noconfirm; else zypper --non-interactive refresh; fi',
    'Service manager': 'sudo systemctl daemon-reload && systemctl is-active --quiet dbus.socket',
    'New login shell': 'sudo --login --user="$(id -un)" -- true',
    Chrome: 'google-chrome --headless=new --disable-gpu --user-data-dir="$(mktemp -d)" --dump-dom https://example.com | grep -q "Example Domain"',
    Firefox: 'cd "$(mktemp -d)" && timeout 90 firefox --headless --profile "$PWD" --screenshot "$PWD/page.png" https://example.com && test -s page.png',
  };
  return Object.fromEntries(
    Object.entries({ ...commonChecks, ...(isMacOs ? macOsChecks : linuxChecks) }).filter(([name]) => !onlyNames || onlyNames.includes(name)).map(([name, command]) => {
      const result = shell(command, 3 * 60 * 1000);
      return [name, result.status === 0 ? 'ok' : `failed: ${result.stderr.trim().split('\n').at(-1).slice(0, 200)}`];
    }),
  );
}

function runFile(file, timeout) {
  const start = process.hrtime.bigint();
  // From another folder and without a terminal, so that nothing depends on either.
  const result = spawnSync('bash', [file], {
    cwd: '/tmp', input: '', timeout, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  const lines = (text) => (text ?? '').split('\n').filter((line) => line.trim().length > 0);
  return {
    exitCode: result.status,
    seconds: Math.round(Number(process.hrtime.bigint() - start) / 1e8) / 10,
    finished: result.status === 0 && result.stdout.includes(END_MARKER),
    output: lines(result.stdout).slice(-60),
    errors: lines(result.stderr).slice(-60),
  };
}

function shell(command, timeout = 60 * 1000) {
  const result = spawnSync('bash', ['-c', command], {
    input: '', timeout, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  });
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

function readState() {
  const state = new Map();
  readFiles(state);
  if (isMacOs) {
    readMacOsSettings(state);
  } else {
    readLinuxSettings(state);
  }
  return state;
}

function readFiles(state) {
  const roots = isMacOs
    ? ['/private/etc', '/Library/LaunchAgents', '/Library/LaunchDaemons', home]
    : ['/etc', '/var/lib/privacy.sexy', '/var/crash', '/usr/lib/sysctl.d', home];
  // Tool folders of the runner image, and what the system itself writes all the time.
  const skipped = [
    'actions-runner', 'work', 'runners', '.cargo', '.rustup', '.nvm', '.npm', '.dotnet', '.ghcup', '.android',
    '.gradle', '.nuget', '.sdkman', '.local/share/powershell', '.local/state/systemd', '.local/share/keyrings',
    'Library/Android', 'Library/Developer', 'Library/Preferences', 'Library/Biome', 'Library/Metadata', 'Library/Group Containers',
    'Library/Containers', 'Library/Daemon Containers', 'Library/Assistant', 'Library/Suggestions', 'Library/HTTPStorages',
    'hostedtoolcache',
  ].map((folder) => `-path '${home}/${folder}'`).join(' -o ');
  const sum = isMacOs ? 'shasum' : 'sha1sum';
  const { stdout } = shell(
    `for root in ${roots.map((root) => `'${root}'`).join(' ')}; do sudo test -d "$root" && sudo find "$root" -xdev \\( ${skipped} \\) -prune -o -type f -size -1024k -exec ${sum} {} +; done`,
    5 * 60 * 1000,
  );
  for (const line of stdout.split('\n')) {
    const match = /^\\?([0-9a-f]{40}) [ *](.*)$/.exec(line);
    if (match) {
      state.set(`file:${match[2]}`, match[1].slice(0, 10));
    }
  }
}

function readLines(state, prefix, command, separator) {
  for (const line of shell(command).stdout.split('\n')) {
    const text = line.trim();
    const position = separator ? text.search(separator) : -1;
    if (text && position !== -1) {
      state.set(`${prefix}:${text.slice(0, position)}`, text.slice(position).trim());
    } else if (text) {
      state.set(`${prefix}:${text}`, 'present');
    }
  }
}

function readLinuxSettings(state) {
  readLines(state, 'unit', 'systemctl list-unit-files --no-legend --no-pager', /\s/);
  readLines(state, 'user unit', 'systemctl --user list-unit-files --no-legend --no-pager', /\s/);
  readLines(state, 'kernel', 'sudo sysctl --all 2>/dev/null', / = /);
  readLines(state, 'package', "if command -v dpkg-query >/dev/null; then dpkg-query --show --showformat '${binary:Package}\\n'; elif command -v rpm >/dev/null; then rpm --query --all --queryformat '%{NAME}\\n'; else pacman --query --quiet; fi");
  for (const line of shell('command -v gsettings >/dev/null && gsettings list-recursively').stdout.split('\n')) {
    const match = /^(\S+ \S+) (.*)$/.exec(line);
    if (match) {
      state.set(`gsettings:${match[1]}`, match[2]);
    }
  }
}

function readMacOsSettings(state) {
  const readDefaults = (prefix, command) => {
    // `defaults read` prints one dictionary per domain; a domain starts at the fourth column.
    let domain = '';
    for (const line of shell(command).stdout.split('\n')) {
      const start = /^ {4}(\S.*) = +\{$/.exec(line);
      if (start) {
        [, domain] = start;
      } else if (/^ {8}\S.* =/.test(line)) {
        const [, name, value] = /^ {8}(.*?) = +(.*)$/.exec(line) ?? [];
        if (name) {
          state.set(`${prefix}:${domain} ${name}`, value);
        }
      }
    }
  };
  readDefaults('defaults', 'defaults read');
  readDefaults('defaults (this host)', 'defaults -currentHost read');
  readDefaults('defaults (root)', 'sudo -H defaults read');
  // One shell for all files: starting one for each file takes most of the time of a run.
  const readPlists = 'find /Library/Preferences "/Library/Managed Preferences" /private/var/db/SystemPolicy-prefs.plist -name "*.plist" -type f 2>/dev/null | while IFS= read -r file; do echo "@file $file"; defaults read "${file%.plist}" 2>/dev/null; done';
  let plistPath = '';
  for (const line of shell(`sudo bash -c '${readPlists}'`, 3 * 60 * 1000).stdout.split('\n')) {
    const match = /^ {4}(\S.*?) = +(.*)$/.exec(line);
    if (line.startsWith('@file ')) {
      plistPath = line.slice('@file '.length);
    } else if (match) {
      state.set(`plist:${plistPath} ${match[1]}`, match[2]);
    }
  }
  const user = userInfo().uid;
  readLines(state, 'launchd (system)', 'sudo launchctl print-disabled system', / => /);
  readLines(state, 'launchd (user)', `launchctl print-disabled gui/${user}; launchctl print-disabled user/${user}`, / => /);
  readLines(state, 'loaded (system)', "sudo launchctl list | awk 'NR > 1 { print $3 }' | grep -v '^application\\.\\|0x'");
  readLines(state, 'power', 'pmset -g custom', /\s+\S+$/);
  const commands = {
    gatekeeper: 'spctl --status',
    firewall: 'f=/usr/libexec/ApplicationFirewall/socketfilterfw; "$f" --getglobalstate; "$f" --getstealthmode; "$f" --getallowsigned; "$f" --getblockall',
    printing: 'cupsctl',
    'remote login': 'sudo systemsetup -getremotelogin; sudo systemsetup -getremoteappleevents',
    'guest account': 'sysadminctl -guestAccount status; sysadminctl -smbGuestAccess status; sysadminctl -afpGuestAccess status',
    'computer names': 'scutil --get ComputerName; scutil --get LocalHostName; scutil --get HostName',
  };
  for (const [name, command] of Object.entries(commands)) {
    const result = shell(command);
    // Some of these tools answer on the error stream, with the time in front.
    state.set(`setting:${name}`, `${result.stdout}${result.stderr}`.replace(/^\d{4}-\d\d-\d\d \S+ \S+ /gm, '').trim().replace(/\n/g, ' / '));
  }
}

/* Everything that differs between two moments in which no script ran. */
function findUnstableNames() {
  const names = new Set();
  let previous = readState();
  console.log(`Watching ${previous.size} values`);
  for (let round = 0; round < 3; round++) {
    shell('sleep 5');
    const next = readState();
    for (const name of new Set([...previous.keys(), ...next.keys()])) {
      if (previous.get(name) !== next.get(name)) {
        names.add(name);
      }
    }
    previous = next;
  }
  console.log(`Ignoring ${names.size} values that change on their own`);
  return names;
}

function readCode(entry) {
  return ['apply', ...(entry.reversible ? ['revert'] : [])]
    .map((direction) => readFileSync(join(input, `${String(entry.index).padStart(4, '0')}.${direction}.sh`), 'utf8'))
    .join('\n');
}

function compareStates(before, after, code) {
  const changes = [];
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    const [old, current] = [before.get(name), after.get(name)];
    if (old !== current && !unstableNames.has(name) && !isAlwaysChanging(name) && !isMacOsBackgroundWork(name, code)) {
      changes.push(`${name}: ${old ?? '<absent>'} => ${current ?? '<absent>'}`);
    }
  }
  return changes.sort().slice(0, 300);
}

function isAlwaysChanging(name) {
  return /^kernel:(fs\.(dentry|inode|file-nr|quota)|kernel\.(random|ns_last_pid|pty\.nr)|net\.netfilter\.nf_conntrack_count|vm\.stat)/.test(name)
    || /^(loaded \(system\)|launchd \(user\)):com\.apple\./.test(name)
    || /(Date|Timestamp|LastSuccess|lastCheck|Count)"?$/i.test(name);
}

/*
 * macOS services rewrite their own settings and databases all the time. Changes in them count only when
 * the script names the settings domain or the file, or when the file belongs to a program with sample files.
 */
function isMacOsBackgroundWork(name, code) {
  if (!isMacOs) {
    return false;
  }
  const domain = /^defaults[^:]*:"?(com\.apple\.[\w.-]+)/.exec(name)?.[1];
  if (domain) {
    return !code.includes(domain);
  }
  const library = `file:${home}/Library/`;
  return name.startsWith(library)
    && !/^(LaunchAgents|Caches\/com\.apple\.Safari|Application Support\/(Firefox|Code|Google|BraveSoftware|Microsoft Edge))\//.test(name.slice(library.length))
    && !code.includes(basename(name));
}

/* Something to find for the scripts that clean up or that change the settings of a program. */
function createSampleFiles() {
  const browserProfile = isMacOs ? 'Library/Application Support' : '.config';
  // Eight characters before the dot, like the names that Firefox creates. The scripts skip other folders.
  const firefoxRoots = isMacOs
    ? ['Library/Application Support/Firefox/Profiles/abcd1234.default-release']
    : ['.mozilla/firefox/abcd1234.default-release', '.config/mozilla/firefox/abcd1234.default-release', '.var/app/org.mozilla.firefox/.mozilla/firefox/abcd1234.default-release', '.var/app/org.mozilla.firefox/config/mozilla/firefox/abcd1234.default-release'];
  const chromiumNames = isMacOs
    ? ['Google/Chrome', 'BraveSoftware/Brave-Browser', 'Microsoft Edge']
    : ['google-chrome', 'chromium', 'BraveSoftware/Brave-Browser'];
  const settings = isMacOs ? 'Library/Application Support/Code/User/settings.json' : '.config/Code/User/settings.json';
  const samples = {
    ...Object.fromEntries(firefoxRoots.flatMap((root) => [
      [`${root}/user.js`, 'user_pref("browser.startup.page", 3);\n'],
      [`${root}/prefs.js`, 'user_pref("browser.startup.page", 3);\n'],
      [`${root}/places.sqlite`, 'sample'],
      [`${root}/cookies.sqlite`, 'sample'],
      [`${root}/logins.json`, '{}'],
      [`${root}/crashes/sample.dmp`, 'sample'],
    ])),
    ...Object.fromEntries(chromiumNames.flatMap((name) => [
      [`${browserProfile}/${name}/Default/History`, 'sample'],
      [`${browserProfile}/${name}/Default/Cookies`, 'sample'],
      [`${browserProfile}/${name}/Default/Preferences`, '{}'],
    ])),
    [settings]: '{\n  // A comment\n  "editor.fontSize": 14,\n  "telemetry.telemetryLevel": "error"\n}\n',
    '.bash_history': 'ls\n',
    '.zsh_history': 'ls\n',
    '.python_history': 'print()\n',
    '.viminfo': '# sample\n',
    '.lesshst': '.less-history-file:\n',
    '.node_repl_history': '1\n',
    '.mysql_history': 'select 1;\n',
    '.psql_history': 'select 1;\n',
    '.sqlite_history': 'select 1;\n',
    '.wget-hsts': '# HSTS\n',
    ...Object.fromEntries(['.thunderbird', '.var/app/org.mozilla.Thunderbird/.thunderbird', 'snap/thunderbird/common/.thunderbird', 'snap/thunderbird/current/.config/thunderbird']
      .filter((root) => root === '.thunderbird' || !isMacOs)
      .flatMap((root) => [
        [`${root}/abcd1234.default-release/prefs.js`, 'user_pref("mail.check", 1);\n'],
        [`${root}/abcd1234.default-release/places.sqlite`, 'sample'],
      ])),
    ...(isMacOs ? {
      'Library/Caches/com.apple.Safari/sample': 'sample',
      '.Trash/sample file.txt': 'sample',
    } : {
      '.cache/thumbnails/normal/sample.png': 'sample',
      '.local/share/recently-used.xbel': '<xbel/>\n',
      '.local/share/Trash/files/sample file.txt': 'sample',
    }),
  };
  for (const [name, content] of Object.entries(samples)) {
    const file = join(home, name);
    try {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content, { flag: 'wx' }); // Fails if the file exists
    } catch (error) {
      if (error.code !== 'EEXIST') {
        console.log(`Could not create ${file}: ${error.message}`);
        rmSync(file, { force: true });
      }
    }
  }
}
