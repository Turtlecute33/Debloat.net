import { describe, it, expect } from 'vitest';
import { OperatingSystem } from '@/domain/OperatingSystem';
import type { CollectionData, ExecutableData } from '@/application/collections/';
import type { CatalogChangesData } from '@/application/collections/changes/';
import WindowsCollection from '@/application/collections/windows.yaml';
import MacOsCollection from '@/application/collections/macos.yaml';
import LinuxCollection from '@/application/collections/linux.yaml';
import WindowsChanges from '@/application/collections/changes/windows.yaml';
import MacOsChanges from '@/application/collections/changes/macos.yaml';
import LinuxChanges from '@/application/collections/changes/linux.yaml';
import { RevertedNameSuffix } from '@/application/Context/State/Code/Generation/UserScriptGenerator';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';
import type { SupportedOperatingSystem } from '@tests/shared/TestCases/SupportedOperatingSystems';
import { replayCatalogChanges, writeMissingEntries, type PresetLevel } from './CatalogChangeReplay';
import { getBaselineScripts } from './BaselineScripts';

/*
  Opening a saved script depends on a complete history: a script that is renamed without an entry
  is lost for everybody who saved it under the old name.
*/
describe('catalog changes', () => {
  const testScenarios: Record<SupportedOperatingSystem, {
    readonly fileName: string;
    readonly collection: CollectionData;
    readonly changes: CatalogChangesData;
  }> = {
    [OperatingSystem.Windows]: {
      fileName: 'windows.yaml', collection: WindowsCollection, changes: WindowsChanges,
    },
    [OperatingSystem.macOS]: {
      fileName: 'macos.yaml', collection: MacOsCollection, changes: MacOsChanges,
    },
    [OperatingSystem.Linux]: {
      fileName: 'linux.yaml', collection: LinuxCollection, changes: LinuxChanges,
    },
  };
  Object.entries(testScenarios).forEach(([os, { fileName, collection, changes }]) => {
    describe(fileName, () => {
      const baseline = getBaselineScripts(Number(os));
      const currentScripts = collectScripts(collection.actions);
      const { recorded, mistakes } = replayCatalogChanges(baseline, changes);
      it('has only entries that fit the catalog of their day', () => {
        expect(mistakes, formatAssertionMessage([
          `Correct these entries in "src/application/collections/changes/${fileName}":`,
          ...mistakes.map((mistake) => `- ${mistake}`),
        ])).to.have.lengthOf(0);
      });
      it('leads to the names and presets of the current catalog', () => {
        const missingEntries = writeMissingEntries(recorded, currentScripts);
        expect(missingEntries, formatAssertionMessage([
          `"src/application/collections/changes/${fileName}" misses the entries below.`,
          'Add them at the end, under the day on which the change is published.',
          'Replace every TODO with a short reason, which the site shows to users.',
          'If a script in "added" is an old one with a new name, move it with its old name from',
          '"removed" to "renamed". Check the guessed pairs in "renamed" too.',
          '',
          '  - date: YYYY-MM-DD',
          missingEntries,
        ])).to.equal('');
      });
      it('has no name that looks like a reverted script', () => {
        const names = [...baseline.keys(), ...recorded.keys(), ...currentScripts.keys()];
        const ambiguousNames = names.filter((name) => name.endsWith(RevertedNameSuffix));
        expect(ambiguousNames).to.have.lengthOf(0);
      });
    });
  });
});

describe('CatalogChangeReplay', () => {
  it('writes every kind of missing entry', () => {
    // arrange
    const recorded = new Map<string, PresetLevel>([
      ['same', 'standard'],
      ['Old: gone', 'none'],
      ['Disable x', 'standard'],
      ['left', 'strict'],
      ['lowered', 'standard'],
      ['raised', 'none'],
    ]);
    const current = new Map<string, PresetLevel>([
      ['same', 'standard'],
      ['Disable x (breaks y)', 'strict'],
      ['left', 'none'],
      ['lowered', 'strict'],
      ['raised', 'standard'],
      ['"new"', 'strict'],
      ['new without preset', 'none'],
    ]);
    // act
    const entries = writeMissingEntries(recorded, current);
    // assert
    expect(entries.split('\n')).to.deep.equal([
      '    renamed:',
      '      - from: Disable x',
      '        to: Disable x (breaks y)',
      '    removed:',
      '      - name: "Old: gone"',
      '        reason: TODO',
      '    added:',
      '      - name: "\\"new\\""',
      '        recommend: strict',
      '      - name: new without preset',
      '    leftPresets:',
      '      - name: left',
      '        reason: TODO',
      '    levelChanged:',
      '      - name: Disable x (breaks y)',
      '        from: standard',
      '        to: strict',
      '        reason: TODO',
      '      - name: lowered',
      '        from: standard',
      '        to: strict',
      '        reason: TODO',
      '      - name: raised',
      '        from: none',
      '        to: standard',
    ]);
  });
  it('keeps the preset of a script that another one was merged into', () => {
    // act
    const { recorded, mistakes } = replayCatalogChanges(new Map([['kept', 'none'], ['merged', 'standard']]), {
      baseline: { version: 'v1.0.0', date: '2026-01-01' },
      changes: [{ date: '2026-01-02', renamed: [{ from: 'merged', to: 'kept' }] }],
    });
    // assert
    expect(mistakes).to.have.lengthOf(0);
    expect([...recorded]).to.deep.equal([['kept', 'none']]);
  });
  it('reports entries that do not fit', () => {
    // act
    const { mistakes } = replayCatalogChanges(new Map([['a', 'standard'], ['b', 'none']]), {
      baseline: { version: 'v1.0.0', date: '2026-01-01' },
      changes: [
        {
          date: '2026-01-02',
          renamed: [{ from: 'unknown', to: 'c' }],
          removed: [{ name: 'gone', reason: 'TODO' }],
          added: [{ name: 'a' }],
          leftPresets: [{ name: 'b', reason: '' }],
          levelChanged: [
            { name: 'a', from: 'standard', to: 'strict' },
            { name: 'd', from: 'none', to: 'strict' },
          ],
        },
        { date: '2026-01-02' },
      ],
    });
    // assert
    expect(mistakes).to.deep.equal([
      '2026-01-02: renamed: "unknown" did not exist',
      '2026-01-02: removed: "gone" did not exist',
      '2026-01-02: removed: "gone" needs a reason',
      '2026-01-02: added: "a" existed already',
      '2026-01-02: leftPresets: "b" was not in a preset',
      '2026-01-02: leftPresets: "b" needs a reason',
      '2026-01-02: levelChanged: "a" was "none", not "standard"',
      '2026-01-02: levelChanged: "a" needs a reason',
      '2026-01-02: levelChanged: "d" did not exist (use its new name)',
      '2026-01-02: has to come after 2026-01-02, and each day can be used once',
    ]);
  });
});

function collectScripts(executables: readonly ExecutableData[]): Map<string, PresetLevel> {
  return new Map(executables.flatMap((executable): [string, PresetLevel][] => {
    if ('category' in executable) {
      return [...collectScripts(executable.children)];
    }
    return [[executable.name, (executable.recommend ?? 'none') as PresetLevel]];
  }));
}
