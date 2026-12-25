import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

/*
  These tests compile the real macOS collection and assert on the generated code.

  Each case covers a script that reported success without doing what it says, or a revert that
  could leave the Mac less protected than it was.
*/

const scripts = loadCollections(new ProjectDetailsStub())
  .filter((collection) => collection.os === OperatingSystem.macOS)
  .flatMap((collection) => collection.actions)
  .flatMap((action) => action.getAllScriptsRecursively());

function getScript(name: string): Script {
  const script = scripts.find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}"`);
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

function expectInOrder(code: string, snippets: readonly string[], context: string): void {
  let position = -1;
  for (const snippet of snippets) {
    const next = code.indexOf(snippet, position + 1);
    expect(next, formatAssertionMessage([
      `${context}: expected "${snippet}" after the previous snippet.`,
      ...snippets,
    ])).to.be.greaterThan(position);
    position = next;
  }
}

describe('compiled macOS collection safety', () => {
  describe('AddFirefoxPrefs', () => {
    const firefoxScripts = () => scripts.filter((script) => script.code.execute.includes('firefox_profile_name='));

    it('accepts the folder names of both Firefox profile managers, when applying and reverting', () => {
      /*
        The profile manager that Firefox has since version 144 builds the folder prefix from base64,
        so it contains uppercase letters. Those profiles were skipped without a message.
      */
      const names = [
        { name: 'c7IZaLu7.Work', isProfile: true },
        { name: 'abcd1234.default-release', isProfile: true },
        { name: 'old.backup', isProfile: false },
        { name: 'Backup of c7IZaLu7.Work', isProfile: false },
      ];
      expect(firefoxScripts().length).to.be.greaterThan(0);
      for (const script of firefoxScripts()) {
        for (const code of [script.code.execute, getRevert(script)]) {
          const pattern = code.match(/"\$firefox_profile_name" =~ (\S+) \]\]/)?.[1];
          expect(pattern, script.name).to.not.equal(undefined);
          for (const { name, isProfile } of names) {
            expect(new RegExp(pattern ?? '').test(name), `${script.name}: ${name}`).to.equal(isProfile);
          }
        }
      }
    });
  });

  describe('DeleteGlob', () => {
    it('reports a folder that cannot be listed instead of treating it as empty', () => {
      // macOS denies listing a protected folder without Full Disk Access, also to root. With
      // `nullglob` that gave no matches, so the script said that there was nothing to delete.
      const deletingScripts = scripts.filter((script) => script.code.execute.includes('glob_pattern='));

      expect(deletingScripts.length).to.be.greaterThan(0);
      for (const script of deletingScripts) {
        expectInOrder(script.code.execute, [
          'elif [ ! -d "$glob_directory" ]; then',
          'elif ! ls "$glob_directory" > /dev/null 2>&1; then',
          'Full Disk Access',
          'shopt -s nullglob',
        ], script.name);
      }
    });
  });

  it('keeps scripts that can cut off remote access out of the presets', () => {
    const names = [
      'Disable incoming SSH and SFTP remote logins',
      'Disable Screen Sharing',
      'Disable remote management service',
    ];
    for (const name of names) {
      expect(getScript(name).level, name).to.equal(undefined);
    }
  });

  it('turns SMB guest access back on only if privacy.sexy turned it off', () => {
    /*
      Revert ran `-smbGuestAccess on` unconditionally, which opened the shared folders to anyone on
      the network where guest access had been off. It writes `AllowGuestAccess` itself, so deleting
      that preference has to come first.
    */
    const script = getScript('Disable guest file sharing over SMB');

    expectInOrder(script.code.execute, [
      'sysadminctl -smbGuestAccess status',
      'Skipping, SMB guest access is already disabled.',
      'printf \'on\\n\' > "$smb_guest_state"',
      'sysadminctl -smbGuestAccess off',
      'sysadminctl -smbGuestAccess status',
    ], script.name);
    expectInOrder(getRevert(script), [
      'if [ ! -e "$smb_guest_state" ]; then',
      'defaults delete',
      'sysadminctl -smbGuestAccess on',
      'rm -f "$smb_guest_state"',
    ], script.name);
  });

  it('reads the remote Apple events state back instead of trusting the exit code', () => {
    // `systemsetup` needs Full Disk Access for this change and can exit with 0 without applying it.
    const script = getScript('Disable remote Apple events');
    const revert = getRevert(script);

    expectInOrder(script.code.execute, [
      'printf \'on\\n\' > "$remote_events_state"',
      'systemsetup -setremoteappleevents off',
      'if [[ "$(systemsetup -getremoteappleevents 2>/dev/null)" == *Off ]]; then',
      'rm -f "$remote_events_state"',
    ], script.name);
    expectInOrder(revert, [
      'systemsetup -setremoteappleevents on',
      'if [[ "$(systemsetup -getremoteappleevents 2>/dev/null)" == *On ]]; then',
      'rm -f "$remote_events_state"',
    ], script.name);
    for (const code of [script.code.execute, revert]) {
      expect(code).to.not.match(/if systemsetup -setremoteappleevents/);
    }
  });

  it('uninstalls GoogleUpdater and uses `ksinstall --nuke` only without it', () => {
    // Next to GoogleUpdater, `ksinstall` is a stub that rejects `--nuke` and keeps the updater.
    const { execute } = getScript('Remove Google Software Update service').code;

    expectInOrder(execute, [
      'if [ -f "$google_updater" ]; then',
      'run_as_target_user "$google_updater" --uninstall',
      'elif [ ! -f "$google_update_tool" ]; then',
      'run_as_target_user "$google_update_tool" --nuke',
    ], 'Remove Google Software Update service');
  });

  it('deletes nothing from the Google Drive cache while Google Drive runs', () => {
    // The cache also holds changes that are not uploaded yet.
    const { execute } = getScript('Clear Google Drive cache').code;

    expectInOrder(execute, [
      "pgrep -x 'Google Drive'",
      'elif rm -rfv "$google_drive_directory"',
    ], 'Clear Google Drive cache');
    expect(execute).to.not.include('killall');
  });

  it('clears the recent Safari searches as the invoking user', () => {
    // It wrote the pre-Yosemite key as root, so the searches stayed.
    const { execute } = getScript('Clear search term history embedded in Safari preferences').code;

    expect(execute).to.include('run_as_target_user defaults delete com.apple.Safari RecentWebSearches');
    expect(execute).to.not.include('RecentSearchStrings');
  });

  it('writes the Handoff preferences for the user and for this Mac, and reverts both', () => {
    // A value stored for this Mac (`-currentHost`) overrides the one stored for all of them.
    const script = getScript('Disable Handoff and Continuity');

    for (const code of [script.code.execute, getRevert(script)]) {
      for (const key of ['ActivityAdvertisingAllowed', 'ActivityReceivingAllowed']) {
        expect(code.split(`preference_key='${key}'`), key).to.have.lengthOf(3);
      }
      expect(code).to.include('privacy.sexy/defaults/$preference_state_id');
      expect(code).to.include('privacy.sexy/defaults-current-host/$preference_state_id');
    }
  });
});
