import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';

const windowsScripts: readonly Script[] = loadCollections(new ProjectDetailsStub())
  .filter((collection) => collection.os === OperatingSystem.Windows)
  .flatMap((collection) => collection.getAllScripts());

function getScript(name: string): Script {
  const script = windowsScripts.find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}"`);
  }
  return script;
}

describe('Windows bloatware scripts', () => {
  describe('OneDrive folder backup', () => {
    /*
      Folder backup moves Desktop, Documents and Pictures into the OneDrive folder and may keep the
      files only in the cloud. They stop opening once OneDrive is removed or blocked by policy.
    */
    const guardedScripts = [
      {
        name: 'Remove OneDrive through official installer',
        action: "-ArgumentList '/uninstall'",
      },
      {
        name: 'Disable OneDrive usage (stops file sync and folder backup)',
        action: 'reg add \'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\OneDrive\'',
      },
      {
        name: 'Remove OneDrive installation files and cache',
        action: 'Remove-Item -LiteralPath $directory',
      },
    ];

    for (const { name, action } of guardedScripts) {
      it(`is checked before applying "${name}"`, () => {
        const { execute } = getScript(name).code;
        const guardExit = execute.indexOf('Exit 0');

        expect(execute).to.include('Explorer\\User Shell Folders');
        // The user can move the OneDrive folder, so its default location is not enough.
        expect(execute).to.include("GetValue('UserFolder')");
        // Windows stores the OneDrive folder itself here once it is moved. This is not a backup.
        expect(execute).to.include('{A52BBA46-E9E1-435F-B3D9-28DAA648C0F6}');
        expect(execute).to.include('$oneDriveOwnFolders -contains $folderName');
        expect(guardExit).to.be.greaterThan(-1);
        expect(execute.indexOf(action)).to.be.greaterThan(guardExit);
      });

      it(`is not checked before reverting "${name}"`, () => {
        expect(getScript(name).code.revert ?? '').to.not.include('User Shell Folders');
      });
    }

    it('deletes both policies on revert', () => {
      const { revert } = getScript('Disable OneDrive usage (stops file sync and folder backup)').code;

      expect(revert).to.include("@('DisableFileSyncNGSC', 'DisableFileSync')");
      expect(revert).to.include("reg delete 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\OneDrive'");
    });
  });

  describe('time server on a computer joined to a Windows domain', () => {
    // Members of a domain take the time from its controllers. Another source can break sign-in.
    const { execute, revert } = getScript('Set NTP (time) server to `pool.ntp.org`').code;
    const domainCheck = '.PartOfDomain) { Exit 10 }"';

    it('is not changed', () => {
      const [beforeElse, afterElse] = execute.split(') else (');

      expect(beforeElse).to.include(domainCheck);
      expect(beforeElse).to.not.include('w32tm');
      expect(afterElse).to.include('0.pool.ntp.org');
    });

    it('goes back to the domain controllers on revert', () => {
      const [beforeElse, afterElse] = (revert ?? '').split(') else (');

      expect(beforeElse).to.include(domainCheck);
      expect(beforeElse).to.include('w32tm /config /syncfromflags:domhier /update');
      expect(afterElse).to.include('/manualpeerlist:"time.windows.com,0x1"');
      expect(afterElse).to.include('net start w32time');
    });
  });

  it('does not bring back scripts for components that no supported Windows version has', () => {
    const removedScripts = [
      'Disable automatic OneDrive installation',
      'Disable "XPS Viewer" feature',
      'Disable "Scan Management" feature',
      'Disable "Windows Fax and Scan" feature',
      'Remove "Microsoft Text Input Application" app',
      'Remove "Microsoft PPI Projection" app',
      'Remove "Holographic First Run" app',
      'Remove "Secondary Tile Experience" app',
      'Remove "Windows Feedback" app',
      'Remove "Contact Support" app',
    ];

    expect(windowsScripts.map((script) => script.name)
      .filter((name) => removedScripts.includes(name))).to.deep.equal([]);
  });
});
