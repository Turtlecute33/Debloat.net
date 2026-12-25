import { describe, expect, it } from 'vitest';
import { loadCollections } from '@/application/Application/Loader/Collections/CollectionsLoader';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { Script } from '@/domain/Executables/Script/Script';
import { ProjectDetailsStub } from '@tests/unit/shared/Stubs/ProjectDetailsStub';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';

function getWindowsScripts(): readonly Script[] {
  const collection = loadCollections(new ProjectDetailsStub())
    .find((candidate) => candidate.os === OperatingSystem.Windows);
  if (!collection) {
    throw new Error('Missing collection for Windows');
  }
  return collection.getAllScripts();
}

function getScript(name: string): Script {
  const script = getWindowsScripts().find((candidate) => candidate.name === name);
  if (!script) {
    throw new Error(`Missing script "${name}"`);
  }
  return script;
}

describe('Defender and SmartScreen collection regressions', () => {
  it('turns off SmartScreen for Store apps with the value that Windows reads', () => {
    // The machine-wide step wrote `Enabled`. Windows ships that key with
    // `EnableWebContentEvaluation` = 1 and without `Enabled`, so the step changed nothing.
    const { code } = getScript('Disable SmartScreen web content checking for Store apps');
    const machineWideKey = String.raw`reg add 'HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\AppHost'`;

    expect(code.execute).to.include(`${machineWideKey} /v 'EnableWebContentEvaluation'`);
    expect(code.revert).to.include(`${machineWideKey} /v 'EnableWebContentEvaluation'`);
    expect(code.revert).to.include("$revertData =  '1'");
    expect(code.execute).to.not.include("/v 'Enabled'");
  });

  it('sets the telemetry preference with the name that `Set-MpPreference` accepts', () => {
    // `DisableCoreService1DSTelemetry` is only the registry value name. As a preference name it is
    // unknown, so `SetMpPreference` skipped the step.
    const { code } = getScript('Disable Defender Antivirus telemetry');

    for (const text of [code.execute, code.revert]) {
      expect(text).to.include("$propertyName = 'DisableCoreServiceTelemetry'");
      expect(text).to.not.include("$propertyName = 'DisableCoreService1DSTelemetry'");
      expect(text).to.include("/v 'DisableCoreService1DSTelemetry'");
    }
  });

  it('does not offer update policies that current Defender does not read', () => {
    const ignoredPolicies = ['CheckAlternateHttpLocation', 'CheckAlternateDownloadLocation'];
    const offenders = getWindowsScripts()
      .filter((script) => ignoredPolicies.some((policy) => script.code.execute.includes(policy)))
      .map((script) => script.name);

    expect(offenders).to.deep.equal([], formatAssertionMessage([
      'Only Windows 7 and Server 2008 R2 read these policies:',
      ...offenders,
    ]));
  });
});
