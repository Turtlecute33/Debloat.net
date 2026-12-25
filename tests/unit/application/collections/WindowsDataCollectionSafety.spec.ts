import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

const windowsScripts = loadCollections(new ProjectDetailsStub())
  .filter((collection) => collection.os === OperatingSystem.Windows)
  .flatMap((collection) => collection.getAllScripts());

function getScript(name: string): Script {
  const matches = windowsScripts.filter((script) => script.name === name);
  if (matches.length !== 1) {
    throw new Error(`Expected one "${name}" script, found ${matches.length}`);
  }
  return matches[0];
}

describe('Windows data collection scripts', () => {
  describe('keeps scripts with a lasting cost out of presets', () => {
    const optInScripts: ReadonlyArray<{ readonly name: string, readonly reason: string }> = [
      {
        name: 'Disable Recall (removes the component and deletes saved snapshots)',
        reason: 'Reverting cannot bring deleted snapshots back.',
      },
      {
        name: 'Disable receipt of Windows preview builds (stops Windows Insider updates)',
        reason: 'A device in the Windows Insider Program stops getting updates.',
      },
    ];

    for (const { name, reason } of optInScripts) {
      it(`"${name}"`, () => {
        expect(getScript(name).level).to.equal(undefined, formatAssertionMessage([
          reason,
          'Keep this script opt-in.',
        ]));
      });
    }
  });

  it('blocks every connectivity check host that its docs list', () => {
    // A hosts file entry covers one exact name, so each documented host needs its own entry.
    const script = getScript(
      'Block Microsoft connectivity check hosts (breaks internet connection status, captive portals)',
    );
    const documentedHosts = [...script.docs.join('\n').matchAll(/^- `([\w.]+)`/gm)]
      .map(([, host]) => host);
    const blockedHosts = [...script.code.execute.matchAll(/^:: Add hosts entries for (\S+)$/gm)]
      .map(([, host]) => host);

    expect(documentedHosts.length).to.be.greaterThan(0);
    expect([...blockedHosts].sort()).to.deep.equal([...documentedHosts].sort());
  });
});
