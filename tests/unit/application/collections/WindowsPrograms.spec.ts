import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import type { Category } from '@/domain/Executables/Category/Category';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

/*
  Safety rules for the scripts under "Configure programs" in the Windows collection. They assert on
  the compiled code, because that is what users run.
*/

const windows = loadCollections(new ProjectDetailsStub())
  .find((collection) => collection.os === OperatingSystem.Windows)!;

function getProgramsCategory(): Category {
  const category = windows.actions.find((action) => action.name === 'Configure programs');
  if (!category) {
    throw new Error('Missing category: "Configure programs"');
  }
  return category;
}

function getScript(name: string): Script {
  const script = getProgramsCategory()
    .getAllScriptsRecursively()
    .find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script: "${name}"`);
  }
  return script;
}

describe('Windows program scripts', () => {
  describe('keeps scripts without a benefit for home users, or with a high cost, out of presets', () => {
    const optInScripts = [
      // Changes files of a signed driver package, which Microsoft says must not be done.
      'Disable Nvidia telemetry drivers (modifies the driver store)',
      // Stops the whole NVIDIA app. "Disable participation in Nvidia telemetry" does not.
      'Remove Nvidia telemetry components (breaks the NVIDIA app)',
      // The policies apply to Microsoft Entra ID profiles only.
      'Disable Edge Copilot browsing data collection (work or school accounts only)',
      // Chrome ignores the policy on computers that no organization manages.
      'Disable Chrome metrics reporting (managed devices only)',
      // Removes a child protection feature and has no documented privacy gain.
      'Disable Edge Family Safety settings',
      // Nobody has documented what the value does.
      'Disable legacy WCM policy calls',
    ];
    for (const scriptName of optInScripts) {
      it(`"${scriptName}"`, () => {
        expect(getScript(scriptName).level).to.equal(undefined);
      });
    }
  });

  describe('keeps scripts with visible effects out of the Standard preset', () => {
    const strictScripts = [
      'Disable Edge payment data storage and ads (stops saved cards from filling in)',
      'Disable Edge experimentation and remote configuration',
      'Set Edge tracking prevention to Strict (may break some websites)',
      'Block Edge third party cookies (may break some websites)',
    ];
    for (const scriptName of strictScripts) {
      it(`"${scriptName}"`, () => {
        expect(getScript(scriptName).level).to.equal(RecommendationLevel.Strict);
      });
    }
  });

  it('does not fail to revert when the service of a program is missing', () => {
    // The services here come with programs that can be missing, or that were removed after the
    // script ran. Without `ignoreMissingOnRevert`, the revert reports a failure for them.
    const serviceScripts = getProgramsCategory()
      .getAllScriptsRecursively()
      .filter((script) => script.code.revert?.includes('$ignoreMissingOnRevert ='));

    expect(serviceScripts.length).to.be.greaterThan(0);

    const offenders = serviceScripts
      .filter((script) => /\$ignoreMissingOnRevert =\s+\$false/.test(script.code.revert ?? ''))
      .map((script) => script.name);

    expect(offenders).to.deep.equal([], formatAssertionMessage([
      'Add `ignoreMissingOnRevert: \'true\'` to the `DisableService` call of:',
      ...offenders,
    ]));
  });

  describe('removes the user variable that earlier versions set with `setx`', () => {
    // It overrides the variable for all users. The old revert left it at `0`, which kept telemetry
    // on, so it has to be gone before the variable for all users can have an effect.
    const optOuts = [
      { scriptName: 'Disable .NET CLI telemetry', variableName: 'DOTNET_CLI_TELEMETRY_OPTOUT' },
      { scriptName: 'Disable PowerShell telemetry', variableName: 'POWERSHELL_TELEMETRY_OPTOUT' },
    ];
    for (const { scriptName, variableName } of optOuts) {
      it(`"${scriptName}"`, () => {
        const { execute, revert } = getScript(scriptName).code;

        for (const code of [execute, revert ?? '']) {
          expect(code).to.include(`$variableName = '${variableName}'`);
          expect(code).to.include("SetEnvironmentVariable($variableName, $null, 'User')");
          expect(code).not.to.match(/\bsetx\b/);
        }
        expect(execute).to.include("GetEnvironmentVariable($variableName, 'User') -cne '0'");
        expect(execute).to.include("SetEnvironmentVariable($variableName, $desiredValue, 'Machine')");
        expect(revert).to.include("@('0', '1') -cnotcontains [Environment]::GetEnvironmentVariable($variableName, 'User')");
        expect(revert).to.include("SetEnvironmentVariable($variableName, $null, 'Machine')");
      });
    }
  });

  it('writes and reverts every Visual Studio Code telemetry setting in one script', () => {
    // `telemetry.enableCrashReporter` had a script of its own. Dropping the value with that script
    // would leave it behind for users who ran it.
    const { execute, revert } = getScript('Disable Visual Studio Code telemetry').code;

    for (const setting of [
      'telemetry.telemetryLevel', 'telemetry.enableTelemetry', 'telemetry.enableCrashReporter',
    ]) {
      expect(execute).to.include(`$propertyKey = '${setting}'`);
      expect(revert).to.include(`$propertyKey = '${setting}'`);
    }
    expect(execute).to.include("$desiredValue = 'off'");
  });

  it('reverts the obsolete Edge Copilot policies that earlier versions set', () => {
    const { revert } = getScript(
      'Disable Edge Copilot browsing data collection (work or school accounts only)',
    ).code;

    for (const policy of [
      'DiscoverPageContextEnabled',
      'CopilotPageContext',
      'CopilotCDPPageContext',
      'EdgeEntraCopilotPageContext',
    ]) {
      expect(revert).to.include(`/v '${policy}'`);
    }
  });
});
