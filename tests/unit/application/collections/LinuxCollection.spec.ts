import { spawnSync } from 'node:child_process';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  afterEach, beforeEach, describe, expect, it,
} from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';
import { splitTextIntoLines } from '@/application/Common/Text/SplitTextIntoLines';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

/*
  These tests compile the real Linux collection. The scripts that edit the settings of Visual Studio
  Code and Firefox do their work in Python, so the tests run that Python against a temporary home
  folder. Only the Python part runs: never the shell code around it, and never as another user.
*/

const collections = loadCollections(new ProjectDetailsStub());

const thunderbirdFlatpakIds = [
  'org.mozilla.thunderbird', 'org.mozilla.thunderbird_esr', 'org.mozilla.Thunderbird',
];

const python = findPython();

const isRoot = process.getuid?.() === 0; // Can write to read-only files

function findPython(): string | undefined {
  return ['python3', 'python'].find((executable) => {
    const result = spawnSync(executable, ['-c', 'import sys; sys.exit(sys.version_info < (3, 8))'], {
      stdio: 'ignore',
      timeout: 30_000,
    });
    return result.status === 0;
  });
}

function getScripts(): readonly Script[] {
  const collection = collections.find((candidate) => candidate.os === OperatingSystem.Linux);
  if (!collection) {
    throw new Error('Missing collection for Linux');
  }
  return collection.actions.flatMap((action) => action.getAllScriptsRecursively());
}

function getScript(name: string): Script {
  const script = getScripts().find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}" in Linux`);
  }
  return script;
}

function getRevert(script: Script): string {
  const { revert } = script.code;
  if (revert === undefined) {
    throw new Error(`"${script.name}" has no revert code`);
  }
  return revert;
}

function getPythonPrograms(code: string): string[] {
  const programs = Array.from(
    code.matchAll(/^\s*run_as_target_user python3 -I (?:- "\$\w+" )?<<'(\w+)'\r?\n([\s\S]*?)\r?\n\1$/gm),
    (match) => match[2],
  );
  expect(programs.length, 'No Python program found in the generated code').to.be.greaterThan(0);
  return programs;
}

function startPython(program: string, home: string, args: readonly string[]) {
  // `-I` ignores `PYTHONUTF8`
  return spawnSync(python as string, ['-I', '-X', 'utf8', '-', ...args], {
    input: program,
    encoding: 'utf-8',
    timeout: 30_000,
    env: { ...process.env, HOME: home, USERPROFILE: home },
  });
}

function runPython(code: string, home: string, args: readonly string[] = []): string {
  return getPythonPrograms(code).map((program) => {
    const result = startPython(program, home, args);
    expect(result.status, formatAssertionMessage([
      'The generated Python program failed:', result.stdout, result.stderr,
    ])).to.equal(0);
    return `${result.stdout}${result.stderr}`;
  }).join('\n');
}

describe('Linux collection', { timeout: 60_000 /* Python starts slowly on some CI runners */ }, () => {
  let home: string;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), 'privacy-sexy-linux-home-'));
  });

  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
  });

  function getHomePath(...segments: readonly string[]): string {
    return join(home, ...segments);
  }

  function apply(scriptName: string): string {
    return runPython(getScript(scriptName).code.execute, home);
  }

  function revert(scriptName: string): string {
    return runPython(getRevert(getScript(scriptName)), home);
  }

  function revertWhileRunning(scriptName: string): string {
    return runPython(getRevert(getScript(scriptName)), home, ['true']);
  }

  function writeHomeFile(relativePath: string, content: string): string {
    const path = getHomePath(relativePath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content, 'utf-8');
    return path;
  }

  function readJson(path: string): unknown {
    return JSON.parse(readFileSync(path, 'utf-8'));
  }

  describe('Visual Studio Code settings', () => {
    const settingsPath = '.config/Code/User/settings.json';
    const telemetryScript = 'Disable Visual Studio Code telemetry';
    const telemetrySettings = {
      'telemetry.telemetryLevel': 'off',
      'telemetry.enableTelemetry': false,
      'telemetry.enableCrashReporter': false,
    };
    const settingsWithComments = [
      '// Place your settings in this file',
      '{',
      '  "http.proxy": "http://localhost:8080/", // A comment after a value',
      '  /* A comment, with a "string" and',
      '     a second line */',
      '  "files.exclude": { "**/*.js": true, "a \\" // b": "/* c */", },',
      '  "editor.rulers": [ 80, 100, ],',
      '  "text": ",}",',
      '}',
      '',
    ].join('\n');
    const parsedSettingsWithComments = {
      'http.proxy': 'http://localhost:8080/',
      'files.exclude': { '**/*.js': true, 'a " // b': '/* c */' },
      'editor.rulers': [80, 100],
      text: ',}',
    };

    it.skipIf(!python)('applies to a file with comments and trailing commas, and reverts', () => {
      // Strict parsing rejected such files, so none of the Visual Studio Code scripts did anything.
      const path = writeHomeFile(settingsPath, settingsWithComments);

      const output = apply(telemetryScript);
      const applied = readJson(path);
      revert(telemetryScript);

      expect(applied).to.deep.equal({ ...parsedSettingsWithComments, ...telemetrySettings });
      expect(output).to.include('comments or trailing commas');
      expect(readFileSync(`${path}.bak`, 'utf-8')).to.equal(settingsWithComments);
      expect(readJson(path)).to.deep.equal(parsedSettingsWithComments);
    });

    it.skipIf(!python)('does not copy a file that is strict JSON', () => {
      const path = writeHomeFile(settingsPath, '{ "a": "https://example.com/,}" }');

      apply(telemetryScript);

      expect(readJson(path)).to.deep.equal({ a: 'https://example.com/,}', ...telemetrySettings });
      expect(existsSync(`${path}.bak`)).to.equal(false);
    });

    it.skipIf(!python || isRoot)('keeps the recorded value when a later run fails', () => {
      // A run that could not write the file still replaced or deleted the record of the first run.
      const scriptName = 'Disable automatic Visual Studio Code extension updates';
      const key = 'extensions.autoUpdate';
      const original = JSON.stringify({ [key]: 'onlyEnabledExtensions' });
      const path = writeHomeFile(settingsPath, original);
      apply(scriptName);
      const applied = readFileSync(path, 'utf-8');

      writeFileSync(path, original, 'utf-8');
      chmodSync(path, 0o444);
      const failedRuns = getPythonPrograms(getScript(scriptName).code.execute)
        .map((program) => startPython(program, home, []).status);
      chmodSync(path, 0o644);
      writeFileSync(path, applied, 'utf-8');
      revert(scriptName);

      expect(failedRuns).to.not.deep.equal([0]);
      expect(readJson(path)).to.deep.equal({ [key]: 'onlyEnabledExtensions' });
    });

    it.skipIf(!python)('makes another copy when there is an earlier one', () => {
      // An earlier copy lacks the comments that were added after it.
      const path = writeHomeFile(settingsPath, settingsWithComments);
      writeHomeFile(`${settingsPath}.bak`, 'earlier copy');

      apply(telemetryScript);

      expect(readFileSync(`${path}.bak`, 'utf-8')).to.equal('earlier copy');
      expect(readFileSync(`${path}.2.bak`, 'utf-8')).to.equal(settingsWithComments);
      expect(existsSync(`${path}.3.bak`)).to.equal(false);
    });

    it.skipIf(!python)('reverts a file that got comments after the script ran', () => {
      const path = writeHomeFile(settingsPath, '{ "a": 1 }');
      apply(telemetryScript);
      const edited = readFileSync(path, 'utf-8').replace('{', '{ // My settings');
      writeFileSync(path, edited, 'utf-8');

      revert(telemetryScript);

      expect(readJson(path)).to.deep.equal({ a: 1 });
      expect(readFileSync(`${path}.bak`, 'utf-8')).to.equal(edited);
    });

    it.skipIf(!python)('leaves a file alone that is not JSON', () => {
      const broken = '{ "a": 1 // no closing brace';
      const path = writeHomeFile(settingsPath, broken);

      const output = apply(telemetryScript) + revert(telemetryScript);

      expect(output).to.include('Error, invalid JSON format');
      expect(readFileSync(path, 'utf-8')).to.equal(broken);
      expect(existsSync(`${path}.bak`)).to.equal(false);
    });

    for (const { description, content } of [
      { description: 'an empty file', content: '' },
      { description: 'a missing file', content: undefined },
    ]) {
      it.skipIf(!python)(`applies to and reverts ${description}`, () => {
        const path = getHomePath(settingsPath);
        mkdirSync(dirname(path), { recursive: true });
        if (content !== undefined) {
          writeFileSync(path, content, 'utf-8');
        }

        apply(telemetryScript);
        const applied = readJson(path);
        revert(telemetryScript);

        expect(applied).to.deep.equal(telemetrySettings);
        expect(readJson(path)).to.deep.equal({});
      });
    }

    it.skipIf(!python)('creates nothing when Visual Studio Code was never started', () => {
      apply(telemetryScript);
      revert(telemetryScript);

      expect(existsSync(getHomePath('.config'))).to.equal(false);
    });

    it.skipIf(!python)('gives the same result when it is applied and reverted twice', () => {
      const original = { 'telemetry.telemetryLevel': 'all', a: 1 };
      const path = writeHomeFile(settingsPath, JSON.stringify(original));

      apply(telemetryScript);
      apply(telemetryScript);
      const applied = readJson(path);
      revert(telemetryScript);
      revert(telemetryScript);

      expect(applied).to.deep.equal({ ...original, ...telemetrySettings });
      expect(readJson(path)).to.deep.equal(original);
    });

    describe('extension updates', () => {
      const scriptName = 'Disable automatic Visual Studio Code extension updates';

      for (const original of [{}, { 'extensions.autoUpdate': true }]) {
        it.skipIf(!python)(`reverts to ${JSON.stringify(original)} after Visual Studio Code changed the value`, () => {
          // Visual Studio Code 1.125 and later replace a stored `false` with "off".
          const path = writeHomeFile(settingsPath, JSON.stringify(original));

          apply(scriptName);
          const applied = readJson(path);
          writeFileSync(path, JSON.stringify({ 'extensions.autoUpdate': 'off' }), 'utf-8');
          apply(scriptName);
          const appliedAgain = readJson(path);
          revert(scriptName);

          expect(applied).to.deep.equal({ 'extensions.autoUpdate': false });
          expect(appliedAgain).to.deep.equal({ 'extensions.autoUpdate': 'off' });
          expect(readJson(path)).to.deep.equal(original);
        });
      }

      it.skipIf(!python)('keeps the choice of a user who turned the updates off before', () => {
        const original = { 'extensions.autoUpdate': 'off' };
        const path = writeHomeFile(settingsPath, JSON.stringify(original));

        apply(scriptName);
        revert(scriptName);

        expect(readJson(path)).to.deep.equal(original);
      });
    });

    describe('Cloud Changes', () => {
      const scriptName = 'Disable Visual Studio Code Cloud Changes (Edit Sessions)';
      const expectedSettings = {
        'workbench.cloudChanges.autoResume': 'off',
        'workbench.cloudChanges.continueOn': 'off',
        'workbench.experimental.cloudChanges.autoStore': 'off',
        'workbench.editSessions.continueOn': 'off',
      };

      function applyEarlierVersion(): void {
        const { execute } = getScript(scriptName).code;
        const target = /target = json\.loads\('.*'\)/g;
        runPython(execute.replaceAll(target, "target = json.loads('false')"), home);
      }

      it.skipIf(!python)('replaces the value of the earlier version, and reverts it', () => {
        // The earlier version wrote `false`, which Visual Studio Code does not read as "off".
        const path = writeHomeFile(settingsPath, '{}');
        applyEarlierVersion();

        apply(scriptName);
        const applied = readJson(path);
        revert(scriptName);

        expect(applied).to.deep.equal(expectedSettings);
        expect(readJson(path)).to.deep.equal({});
      });

      it.skipIf(!python)('reverts the value of the earlier version', () => {
        const path = writeHomeFile(settingsPath, '{}');
        applyEarlierVersion();

        revert(scriptName);

        expect(readJson(path)).to.not.have.property('workbench.editSessions.continueOn');
      });
    });
  });

  describe('Mozilla profile preferences', () => {
    it.skipIf(!python)('finds profiles with uppercase letters in their name, and reverts', () => {
      // The profile manager of newer Firefox versions creates folders such as "c7IZaLu7.Work".
      const scriptName = 'Disable collection of technical and interaction data in Firefox';
      const profiles = ['c7IZaLu7.Work', 'abcd1234.default-release'];
      const otherFolders = ['Crash Reports', 'Pending Pings', 'abcd1234'];
      const getUserJsPath = (folder: string) => getHomePath('.mozilla/firefox', folder, 'user.js');
      for (const folder of [...profiles, ...otherFolders]) {
        mkdirSync(dirname(getUserJsPath(folder)), { recursive: true });
      }

      apply(scriptName);
      const applied = profiles.map((name) => readFileSync(getUserJsPath(name), 'utf-8'));
      const changedOtherFolders = otherFolders.filter((name) => existsSync(getUserJsPath(name)));
      revert(scriptName);
      const remaining = profiles.filter((name) => existsSync(getUserJsPath(name)));

      for (const userJs of applied) {
        expect(splitTextIntoLines(userJs)).to.deep.equal([
          'user_pref("datareporting.healthreport.uploadEnabled", false);',
          'user_pref("datareporting.usage.uploadEnabled", false);',
          '',
        ]);
      }
      expect(changedOtherFolders).to.deep.equal([]);
      // It sets two preferences, but only the first one recorded that `user.js` was missing.
      expect(remaining).to.deep.equal([]);
    });

    it.skipIf(!python)('keeps the Strict mode of tracking protection', () => {
      const scriptName = 'Enable Firefox tracking protection in all windows (may break some websites)';
      const category = 'user_pref("browser.contentblocking.category", ';
      const strictProfile = '.mozilla/firefox/abcd1234.strict';
      const standardProfile = '.mozilla/firefox/efgh5678.standard';
      writeHomeFile(join(strictProfile, 'prefs.js'), `${category}"strict");\n`);
      writeHomeFile(join(standardProfile, 'prefs.js'), `${category}"standard");\n`);
      const readUserJs = (profile: string) => readFileSync(getHomePath(profile, 'user.js'), 'utf-8');

      apply(scriptName);
      const strictUserJs = readUserJs(strictProfile);
      const standardUserJs = readUserJs(standardProfile);
      revert(scriptName);

      expect(strictUserJs).to.not.include(category);
      expect(standardUserJs).to.include(`${category}"custom");`);
      expect(existsSync(getHomePath(strictProfile, 'user.js'))).to.equal(false);
      expect(existsSync(getHomePath(standardProfile, 'user.js'))).to.equal(false);
      expect(readFileSync(getHomePath(strictProfile, 'prefs.js'), 'utf-8')).to.equal(`${category}"strict");\n`);
    });

    it.skipIf(!python)('can be reverted again when Firefox was open during the revert', () => {
      // Firefox writes its preferences when it closes, so the first revert was lost for good.
      const scriptName = 'Enable Global Privacy Control in Firefox';
      const profile = '.mozilla/firefox/abcd1234.default-release';
      const preference = 'user_pref("privacy.globalprivacycontrol.enabled", true);';
      const prefsPath = writeHomeFile(join(profile, 'prefs.js'), '');
      const readPreferences = () => splitTextIntoLines(readFileSync(prefsPath, 'utf-8'));

      apply(scriptName);
      writeFileSync(prefsPath, `${preference}\n`, 'utf-8');
      const firstRevert = revertWhileRunning(scriptName);
      writeFileSync(prefsPath, `${preference}\n`, 'utf-8'); // Firefox closes
      const secondRevert = revert(scriptName);

      expect(firstRevert).to.include('run this revert again');
      expect(existsSync(getHomePath(profile, 'user.js'))).to.equal(false);
      expect(secondRevert).to.include('Restored the original');
      expect(readPreferences()).to.not.include(preference);
    });

    it.skipIf(!python).each([
      {
        scriptName: 'Enable Global Privacy Control in Firefox',
        folder: '.var/app/org.mozilla.firefox/config/mozilla/firefox/abcd1234.default-release',
      },
      {
        scriptName: 'Disable Thunderbird telemetry',
        folder: 'snap/thunderbird/current/.config/thunderbird/abcd1234.default',
      },
    ])('finds the profile of a new installation in $folder', ({ scriptName, folder }) => {
      mkdirSync(getHomePath(folder), { recursive: true });

      apply(scriptName);

      expect(existsSync(getHomePath(folder, 'user.js'))).to.equal(true);
    });

    it.skipIf(!python)('finds the profiles of every Thunderbird Flatpak package', () => {
      const folders = thunderbirdFlatpakIds
        .map((id) => getHomePath('.var/app', id, '.thunderbird/abcd1234.default'));
      for (const folder of folders) {
        mkdirSync(folder, { recursive: true });
      }

      apply('Disable Thunderbird telemetry');

      for (const folder of folders) {
        expect(readFileSync(join(folder, 'user.js'), 'utf-8'), folder)
          .to.include('user_pref("datareporting.healthreport.uploadEnabled", false);');
      }
    });
  });

  it('clears the profiles of every Thunderbird Flatpak package', () => {
    const { execute } = getScript('Clear Thunderbird cookies').code;

    for (const id of thunderbirdFlatpakIds) {
      expect(execute).to.include(
        `run_as_target_user rm -fv -- ~/.var/app/${id}/.thunderbird/*/cookies.sqlite\n`,
      );
    }
  });

  it('clears the backups that Firefox restores tabs from', () => {
    const { execute } = getScript('Clear Firefox open tabs and windows data').code;

    expect(execute).to.include('~/.mozilla/firefox/*/sessionstore.jsonlz4');
    expect(execute).to.include('~/.mozilla/firefox/*/sessionstore-backups/*');
  });

  it('runs `ubuntu-report` as the invoking user, after giving its folder back', () => {
    /*
      As root, it created `~/.cache/ubuntu-report` as a root-owned folder, and the user's own
      `ubuntu-report` could no longer save its state there.
    */
    const script = getScript('Disable participation in metrics reporting in Ubuntu');
    for (const { code, answer } of [
      { code: script.code.execute, answer: 'no' },
      { code: getRevert(script), answer: 'yes' },
    ]) {
      const snippets = [
        'command -v ubuntu-report',
        '[ ! -L "$ubuntu_report_cache" ]',
        'sudo chown --recursive --no-dereference "$target_user:" "$ubuntu_report_cache"',
        `if run_as_target_user ubuntu-report -f send ${answer}; then`,
      ];
      const positions = snippets.map((snippet) => code.indexOf(snippet));

      expect(positions).to.not.include(-1);
      expect(positions).to.deep.equal([...positions].sort((a, b) => a - b));
    }
  });

  it('opts in to `ubuntu-report` again only when the user had agreed before', () => {
    // Opting in sends a full report at once, so reverting must not do it for everyone.
    const script = getScript('Disable participation in metrics reporting in Ubuntu');
    const record = 'touch "$ubuntu_report_state_dir/ubuntu-report-agreed"';
    const recordCheck = 'if [ ! -f "$ubuntu_report_state_dir/ubuntu-report-agreed" ]; then';
    const revertCode = getRevert(script);

    expect(script.code.execute).to.include("! grep --quiet '\"OptOut\": *true' \"$ubuntu_report_last\"");
    expect(script.code.execute).to.include(record);
    expect(script.code.execute.indexOf(record))
      .to.be.lessThan(script.code.execute.indexOf('ubuntu-report -f send no;'));
    expect(revertCode).to.include(recordCheck);
    expect(revertCode.indexOf(recordCheck)).to.be.lessThan(revertCode.indexOf('ubuntu-report -f send yes;'));
  });

  it('reads the untranslated output of `snap list`', () => {
    // On a German system the notes column says "deaktiviert", so no old package was removed.
    const { execute } = getScript('Remove old Snap packages').code;

    expect(execute).to.include('LC_MESSAGES=C LANG=C snap list --all |');
  });

  describe('keeps scripts out of the presets', () => {
    const optInScripts = [
      'Enable Firefox anti-fingerprinting (may break some websites)', // Breaks YouTube playback
      // These two write Firefox's defaults, and could loosen a stricter choice of the user:
      'Enable dynamic First-Party Isolation (dFPI)',
      'Disable outdated Firefox First-Party Isolation (FPI)',
    ];
    for (const name of optInScripts) {
      it(name, () => {
        expect(getScript(name).level).to.equal(undefined);
      });
    }
  });

  it('does not write settings that their application ignores', () => {
    const ignoredSettings = [
      'privacy.partition.network_state',
      'browser.safebrowsing.blockedURIs.enabled',
      'toolkit.telemetry.enabled',
      'toolkit.telemetry.log.level',
      'toolkit.telemetry.log.dump',
      'toolkit.telemetry.cachedClientID',
      'toolkit.telemetry.prioping.enabled',
      'workbench.experimental.editSessions.enabled',
      'settingsSync.keybindingsPerPlatform',
    ];
    const offenders = getScripts().flatMap((script) => ignoredSettings
      .filter((setting) => script.code.execute.includes(`'${setting}'`))
      .map((setting) => `${script.name}: ${setting}`));

    expect(offenders).to.deep.equal([]);
  });
});
