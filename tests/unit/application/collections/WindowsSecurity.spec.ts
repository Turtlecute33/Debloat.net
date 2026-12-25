import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import type { CategoryCollection } from '@/domain/Collection/CategoryCollection';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

/*
  Covers the "Security improvements" and "Block tracking hosts" categories of the Windows
  collection, and the account check at the start of every generated Windows script.
*/

function getWindowsCollection(): CategoryCollection {
  const collection = loadCollections(new ProjectDetailsStub())
    .find((candidate) => candidate.os === OperatingSystem.Windows);
  if (!collection) {
    throw new Error('Missing collection for Windows');
  }
  return collection;
}

const windowsCollection = getWindowsCollection();

function getScript(name: string): Script {
  const script = windowsCollection.getAllScripts().find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}"`);
  }
  return script;
}

describe('Windows security improvements and blocked hosts', () => {
  describe('warning about running as another account', () => {
    // With Administrator protection, or the password of another administrator, `HKCU` and the user
    // folders belong to the other account. Those changes report success but do nothing for the
    // user.
    const { startCode } = windowsCollection.scriptMetadata;
    const elevationIndex = startCode.indexOf('-Verb RunAs');
    const checkIndex = startCode.indexOf('GetOwnerSid');

    it('compares accounts after elevation', () => {
      expect(elevationIndex).to.be.greaterThan(-1);
      expect(checkIndex).to.be.greaterThan(elevationIndex);
    });

    it('stays silent for SYSTEM, for an unknown account and when nobody is signed in', () => {
      // The account is unknown in the constrained language mode of PowerShell.
      expect(startCode).to.include(
        "if ($account -and $account -ne 'S-1-5-18' -and $owners -and $owners -notcontains $account) { exit 3 }",
      );
    });

    it('never ends the run or waits forever for a key press', () => {
      const warning = startCode.slice(startCode.indexOf('if "%ERRORLEVEL%"=="3" ('));

      expect(warning).to.include('echo WARNING:');
      expect(warning).to.include('timeout.exe" /t 30 >nul 2>&1');
      expect(warning).to.not.match(/\b(?:exit|pause|choice|set \/p)\b/i);
    });
  });

  it('leaves secure renegotiation on and repairs older runs', () => {
    // Any other value than `0` turns off all TLS renegotiation, which broke Intune synchronization.
    const { execute, revert } = getScript('Disable insecure renegotiation').code;

    for (const valueName of ['DisableRenegoOnClient', 'DisableRenegoOnServer']) {
      const write = execute.split('\n').find((line) => line.includes(`/v '${valueName}'`));

      expect(write, valueName).to.match(/\$data = +'0';/);
      expect(revert, valueName).to.match(new RegExp(`reg delete .*/v '${valueName}'`));
    }
  });

  it('keeps processor protection settings that the script did not write', () => {
    // `FeatureSettingsOverride` is a bit field, so writing or deleting it also changes the settings
    // for other processor flaws. All three commands skip together, on revert too.
    const { execute, revert } = getScript('Mitigate Spectre Variant 2 and Meltdown in host operating system').code;

    for (const code of [execute, revert ?? '']) {
      const commands = code.split('\n').filter((line) => line.includes("/v 'FeatureSettingsOverride"));

      expect(commands).to.have.lengthOf(3);
      expect(commands.filter((line) => !line.includes(
        'if ($override -band (-bnot (1 -bor 2 -bor 64)))',
      ))).to.deep.equal([]);
    }
  });

  describe('recommendation levels', () => {
    const levels: ReadonlyArray<readonly [string, RecommendationLevel | undefined]> = [
      ['Disable clipboard history (breaks Win + V history)', RecommendationLevel.Strict],
      ['Disable "Windows Connect Now" wizard (breaks the wireless router setup wizard)', RecommendationLevel.Strict],
      ['Block telemetry and user experience hosts (may break saving Office documents to the cloud)', RecommendationLevel.Strict],
      ['Block Edge and Microsoft 365 experimentation hosts', RecommendationLevel.Strict],
      ['Block Windows error reporting hosts (Microsoft Defender may report a threat)', RecommendationLevel.Strict],
      ['Block Spotify service host (breaks Spotify)', undefined],
      ['Block OneNote content host (breaks OneNote add-ins)', undefined],
    ];

    for (const [name, level] of levels) {
      it(`"${name}"`, () => {
        expect(getScript(name).level).to.equal(level, formatAssertionMessage([
          `"${name}" breaks a feature that people use, so a lower level must not include it.`,
        ]));
      });
    }
  });

  describe('keeps hosts that are no longer useful, so that reverting cleans up older runs', () => {
    const hosts: Readonly<Record<string, readonly string[]>> = {
      'Block Windows error reporting hosts (Microsoft Defender may report a threat)': [
        'co4.telecommand.telemetry.microsoft.com',
        'modern.watson.data.microsoft.com',
        'cs11.wpc.v0cdn.net',
        'cs1137.wpc.gammacdn.net',
      ],
      'Block Cortana and Live Tiles hosts (breaks images in Bing results)': [
        'edgeassetservice.azureedge.net',
        'widgetcdn.azureedge.net',
        'fp-vs.azureedge.net',
        't-ring-fdv2.msedge.net',
      ],
      'Block maps data and updates hosts (breaks Bing Maps in other apps and websites)': [
        'maps.windows.com',
      ],
      'Block location data sharing hosts (breaks location in apps)': [
        'location-inference-westus.cloudapp.net',
      ],
      'Block Spotlight ads and suggestions hosts (breaks MSN content and the Edge new tab feed)': [
        'www.msn.com',
      ],
      'Block Spotify service host (breaks Spotify)': ['spclient.wg.spotify.com'],
      'Block OneNote content host (breaks OneNote add-ins)': ['cdn.onenote.net'],
    };

    for (const [name, domains] of Object.entries(hosts)) {
      it(`"${name}"`, () => {
        const { revert } = getScript(name).code;

        expect(domains.filter((domain) => !revert?.includes(`$domain ='${domain}'`))).to.deep.equal([]);
      });
    }
  });
});
