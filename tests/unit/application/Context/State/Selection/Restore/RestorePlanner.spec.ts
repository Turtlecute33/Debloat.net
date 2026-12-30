import { describe, it, expect } from 'vitest';
import type { CatalogChangeSetData } from '@/application/collections/changes/';
import { createRestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanner';
import { parseCatalogChanges } from '@/application/Context/State/Selection/Restore/CatalogChanges';
import type { SavedScriptHeading } from '@/application/Context/State/Selection/Restore/SavedScriptParser';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import type { Script } from '@/domain/Executables/Script/Script';
import { CatalogChangesDataStub } from '@tests/unit/shared/Stubs/CatalogChangesDataStub';
import { CategoryCollectionStub } from '@tests/unit/shared/Stubs/CategoryCollectionStub';
import { CategoryStub } from '@tests/unit/shared/Stubs/CategoryStub';
import { SavedScriptStub } from '@tests/unit/shared/Stubs/SavedScriptStub';
import { ScriptStub } from '@tests/unit/shared/Stubs/ScriptStub';

const DayBeforeSave = '2026-03-09';
const SaveDate = new Date('2026-03-10T12:00:00Z');
const DayAfterSave = '2026-03-11';

describe('createRestorePlan', () => {
  it('describes the file', () => {
    // arrange
    const savedScript = new SavedScriptStub().withDate(SaveDate).withVersion('1.2.3');
    const collection = new CategoryCollectionStub().withOs(OperatingSystem.macOS);
    // act
    const plan = createRestorePlan(
      savedScript,
      collection,
      parseCatalogChanges(new CatalogChangesDataStub()),
    );
    // assert
    expect(plan.os).to.equal(OperatingSystem.macOS);
    expect(plan.savedDate).to.equal(SaveDate);
    expect(plan.savedVersion).to.equal('1.2.3');
  });
  describe('restored', () => {
    it('keeps file order and revert state', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('a'), createScript('b'), createScript('c')],
        headings: [{ name: 'c', isReverted: true }, { name: 'a', isReverted: false }],
      });
      // assert
      expect(plan.restored.map(({ script, isReverted }) => [script.name, isReverted]))
        .to.deep.equal([['c', true], ['a', false]]);
      expect(plan.unavailable).to.have.lengthOf(0);
    });
    it('follows a chain of renames and remembers the name in the file', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('new')],
        headings: ['old'],
        changes: [
          { date: DayAfterSave, renamed: [{ from: 'old', to: 'middle' }] },
          { date: '2026-04-01', renamed: [{ from: 'middle', to: 'new' }] },
        ],
      });
      // assert
      expect(plan.restored.map(({ script, savedNames }) => [script.name, savedNames]))
        .to.deep.equal([['new', ['old']]]);
    });
    describe('two old names of one script', () => {
      const changes: readonly CatalogChangeSetData[] = [{
        date: DayAfterSave,
        renamed: [{ from: 'old 1', to: 'merged' }, { from: 'old 2', to: 'merged' }],
      }];
      [true, false].forEach((isReverted) => {
        it(`restores the script once if both have the same setting (reverted: ${isReverted})`, () => {
          // act
          const plan = createPlan({
            scripts: [createScript('merged')],
            headings: [{ name: 'old 2', isReverted }, { name: 'old 1', isReverted }],
            changes,
          });
          // assert
          expect(plan.restored.map((restored) => [restored.savedNames, restored.isReverted]))
            .to.deep.equal([[['old 2', 'old 1'], isReverted]]);
          expect(plan.unavailable).to.have.lengthOf(0);
        });
        it(`follows the first and reports the second if it has the opposite setting (first reverted: ${isReverted})`, () => {
          // act
          const plan = createPlan({
            scripts: [createScript('merged')],
            headings: [{ name: 'old 2', isReverted }, { name: 'old 1', isReverted: !isReverted }],
            changes,
          });
          // assert
          expect(plan.restored.map((restored) => [restored.savedNames, restored.isReverted]))
            .to.deep.equal([[['old 2'], isReverted]]);
          expect(plan.unavailable.map(({ name }) => name)).to.deep.equal(['old 1']);
          expect(plan.unavailable[0].reason).to.include('"merged"');
        });
      });
    });
    it('remembers the name of a script that was merged into another one of the file', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('kept')],
        headings: ['kept', 'merged', 'kept', 'merged'],
        changes: [{ date: DayAfterSave, renamed: [{ from: 'merged', to: 'kept' }] }],
      });
      // assert
      expect(plan.restored.map(({ savedNames }) => savedNames)).to.deep.equal([['kept', 'merged']]);
      expect(plan.unavailable).to.have.lengthOf(0);
    });
    describe('old name that belongs to another script now', () => {
      const scripts = [createScript('reused'), createScript('moved')];
      const changes: readonly CatalogChangeSetData[] = [
        { date: '2026-03-10', renamed: [{ from: 'reused', to: 'moved' }] },
        { date: DayAfterSave, added: [{ name: 'reused' }] },
      ];
      it('older file: restores the renamed script', () => {
        // act
        const plan = createPlan({ scripts, headings: ['reused'], changes });
        // assert
        expect(plan.restored.map(({ script }) => script.name)).to.deep.equal(['moved']);
      });
      it('newer file: restores the script with that name', () => {
        // act
        const plan = createPlan({
          scripts, headings: ['reused'], changes, savedDate: new Date('2026-03-12'),
        });
        // assert
        expect(plan.restored.map(({ script }) => script.name)).to.deep.equal(['reused']);
      });
      it('older file: does not restore it instead of a script that is gone', () => {
        // act
        const plan = createPlan({
          scripts: [createScript('reused')],
          headings: ['reused'],
          changes: [
            { date: DayAfterSave, renamed: [{ from: 'reused', to: 'moved' }] },
            {
              date: '2026-04-01',
              removed: [{ name: 'moved', reason: 'reason' }],
              added: [{ name: 'reused' }],
            },
          ],
        });
        // assert
        expect(plan.restored).to.have.lengthOf(0);
        expect(plan.unavailable).to.deep.equal([{ name: 'reused', reason: 'reason' }]);
      });
    });
    describe('follows older renames if the date is missing or wrong', () => {
      [undefined, new Date('2030-01-01')].forEach((savedDate) => {
        it(`date: ${savedDate?.toISOString()}`, () => {
          // act
          const plan = createPlan({
            scripts: [createScript('new')],
            headings: ['old'],
            changes: [{ date: DayBeforeSave, renamed: [{ from: 'old', to: 'new' }] }],
            savedDate,
          });
          // assert
          expect(plan.restored.map(({ script }) => script.name)).to.deep.equal(['new']);
        });
      });
    });
  });
  describe('unavailable', () => {
    it('gives the reason for a removed script, also after a rename', () => {
      // act
      const plan = createPlan({
        headings: ['old', 'removed'],
        changes: [
          { date: DayAfterSave, renamed: [{ from: 'old', to: 'new' }] },
          {
            date: '2026-04-01',
            removed: [{ name: 'new', reason: 'reason 1' }, { name: 'removed', reason: 'reason 2' }],
          },
        ],
      });
      // assert
      expect(plan.unavailable).to.deep.equal([
        { name: 'old', reason: 'reason 1' },
        { name: 'removed', reason: 'reason 2' },
      ]);
    });
    it('gives the reason of the script that had the name when the file was saved', () => {
      // act
      const plan = createPlan({
        headings: ['reused'],
        changes: [
          { date: DayBeforeSave, renamed: [{ from: 'reused', to: 'moved' }], added: [{ name: 'reused' }] },
          {
            date: DayAfterSave,
            removed: [{ name: 'moved', reason: 'other reason' }, { name: 'reused', reason: 'reason' }],
          },
        ],
      });
      // assert
      expect(plan.unavailable).to.deep.equal([{ name: 'reused', reason: 'reason' }]);
    });
    it('lists an unknown name once and without a reason', () => {
      // act
      const plan = createPlan({ headings: ['unknown', 'unknown'] });
      // assert
      expect(plan.unavailable).to.deep.equal([{ name: 'unknown', reason: undefined }]);
      expect(plan.restored).to.have.lengthOf(0);
    });
  });
  it('never applies a script that was saved to be reverted', () => {
    // arrange
    const irreversible = createScript('irreversible').withReversibility(false);
    // act
    const plan = createPlan({
      scripts: [irreversible],
      headings: [{ name: 'irreversible', isReverted: true }],
    });
    // assert
    expect(plan.revertUnavailable).to.deep.equal([irreversible]);
    expect(plan.restored).to.have.lengthOf(0);
  });
  describe('preset drops', () => {
    const { Standard, Strict } = RecommendationLevel;
    it('reports scripts by their current name', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('left new'), createScript('strict new').withLevel(Strict)],
        headings: ['left old', 'strict old'],
        changes: [
          {
            date: DayAfterSave,
            leftPresets: [{ name: 'left old', reason: 'left reason' }],
            levelChanged: [{
              name: 'strict old', from: 'standard', to: 'strict', reason: 'strict reason',
            }],
          },
          {
            date: '2026-04-01',
            renamed: [{ from: 'left old', to: 'left new' }, { from: 'strict old', to: 'strict new' }],
          },
        ],
      });
      // assert
      expect(plan.leftPresets.map(({ script, reason }) => [script.name, reason]))
        .to.deep.equal([['left new', 'left reason']]);
      expect(plan.movedToStrict.map(({ script, reason }) => [script.name, reason]))
        .to.deep.equal([['strict new', 'strict reason']]);
    });
    it('reports a rename and a drop of the same day', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('new')],
        headings: ['old'],
        changes: [{
          date: DayAfterSave,
          renamed: [{ from: 'old', to: 'new' }],
          leftPresets: [{ name: 'new', reason: 'reason' }],
        }],
      });
      // assert
      expect(plan.leftPresets.map(({ script }) => script.name)).to.deep.equal(['new']);
    });
    it('reports the last drop only', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('a')],
        headings: ['a'],
        changes: [
          {
            date: DayAfterSave,
            levelChanged: [{
              name: 'a', from: 'standard', to: 'strict', reason: 'first',
            }],
          },
          { date: '2026-04-01', leftPresets: [{ name: 'a', reason: 'last' }] },
        ],
      });
      // assert
      expect(plan.movedToStrict).to.have.lengthOf(0);
      expect(plan.leftPresets.map(({ reason }) => reason)).to.deep.equal(['last']);
    });
    const leftPresets = [{ name: 'a', reason: 'reason' }];
    const unreportedScenarios: Record<string, Parameters<typeof createPlan>[0]> = {
      'drop from before the file': {
        scripts: [createScript('a')], headings: ['a'], changes: [{ date: DayBeforeSave, leftPresets }],
      },
      'reverted script': {
        scripts: [createScript('a')],
        headings: [{ name: 'a', isReverted: true }],
        changes: [{ date: DayAfterSave, leftPresets }],
      },
      'script that is not in the file': {
        scripts: [createScript('a'), createScript('b')],
        headings: ['b'],
        changes: [{ date: DayAfterSave, leftPresets }],
      },
      'script that is back in a preset': {
        scripts: [createScript('a').withLevel(Standard)],
        headings: ['a'],
        changes: [{ date: DayAfterSave, leftPresets }],
      },
    };
    Object.entries(unreportedScenarios).forEach(([description, scenario]) => {
      it(`ignores ${description}`, () => {
        // act
        const plan = createPlan(scenario);
        // assert
        expect(plan.leftPresets).to.have.lengthOf(0);
      });
    });
    it('reports every drop if the file has no date', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('a')],
        headings: ['a'],
        changes: [{ date: DayBeforeSave, leftPresets }],
        savedDate: undefined,
      });
      // assert
      expect(plan.leftPresets).to.have.lengthOf(1);
    });
  });
  describe('addedSince', () => {
    it('lists scripts added on the day of the file or later, highest preset first', () => {
      // arrange
      const { Standard, Strict } = RecommendationLevel;
      // act
      const plan = createPlan({
        scripts: [
          createScript('no preset'),
          createScript('strict').withLevel(Strict),
          createScript('renamed').withLevel(Standard),
          createScript('older'),
          createScript('known'),
        ],
        headings: ['known'],
        changes: [
          { date: DayBeforeSave, added: [{ name: 'older' }] },
          { date: '2026-03-10', added: [{ name: 'no preset' }, { name: 'first name' }, { name: 'gone' }, { name: 'known' }] },
          { date: DayAfterSave, added: [{ name: 'strict' }], renamed: [{ from: 'first name', to: 'renamed' }] },
          { date: '2026-04-01', removed: [{ name: 'gone', reason: 'reason' }] },
        ],
      });
      // assert
      expect(plan.addedSince.map((script) => script.name)).to.deep.equal(['renamed', 'strict', 'no preset']);
      expect(plan.restored.map(({ script }) => script.name)).to.deep.equal(['known']);
    });
    it('is empty if the file has no date', () => {
      // act
      const plan = createPlan({
        scripts: [createScript('a'), createScript('b')],
        headings: ['a'],
        changes: [{ date: DayAfterSave, added: [{ name: 'b' }] }],
        savedDate: undefined,
      });
      // assert
      expect(plan.addedSince).to.have.lengthOf(0);
    });
  });
  describe('file from the day of a release', () => {
    const changes: readonly CatalogChangeSetData[] = [{
      date: '2026-03-10',
      version: 'v1.2.0',
      added: [{ name: 'new' }],
      leftPresets: [{ name: 'left', reason: 'reason' }],
    }];
    const testScenarios: Record<string, {
      readonly savedVersion: string;
      readonly expectedNews: readonly string[];
    }> = {
      'made before the release': { savedVersion: '1.1.9', expectedNews: ['new', 'left'] },
      'made with the release': { savedVersion: '1.2.0', expectedNews: [] },
    };
    Object.entries(testScenarios).forEach(([description, { savedVersion, expectedNews }]) => {
      it(description, () => {
        // act
        const plan = createPlan({
          scripts: [createScript('new'), createScript('left')],
          headings: ['left'],
          changes,
          savedVersion,
        });
        // assert
        const news = [...plan.addedSince, ...plan.leftPresets.map(({ script }) => script)];
        expect(news.map((script) => script.name)).to.deep.equal(expectedNews);
      });
    });
  });
  describe('unrecordedBefore', () => {
    const baselineDate = '2026-01-01';
    const testScenarios: readonly (readonly [Date | undefined, string | undefined])[] = [
      [new Date('2025-12-31T23:59:59Z'), baselineDate],
      [new Date(baselineDate), undefined],
      [undefined, undefined],
    ];
    testScenarios.forEach(([savedDate, expected]) => {
      it(`file date: ${savedDate?.toISOString()}`, () => {
        // act
        const plan = createPlan({ savedDate });
        // assert
        expect(plan.unrecordedBefore?.toISOString().slice(0, 10)).to.equal(expected);
      });
    });
  });
});

/* Without a preset, unlike the stub. */
function createScript(name: string): ScriptStub {
  return new ScriptStub(`id of ${name}`).withName(name).withLevel(undefined);
}

function createPlan(options: {
  readonly scripts?: readonly Script[],
  readonly headings?: readonly (SavedScriptHeading | string)[],
  readonly changes?: readonly CatalogChangeSetData[],
  readonly savedDate?: Date,
  readonly savedVersion?: string,
}) {
  const savedDate = 'savedDate' in options ? options.savedDate : SaveDate;
  return createRestorePlan(
    new SavedScriptStub()
      .withDate(savedDate)
      .withVersion(options.savedVersion)
      .withHeadings(...(options.headings ?? [])),
    new CategoryCollectionStub()
      .withAction(new CategoryStub('parent').withScripts(...(options.scripts ?? []))),
    parseCatalogChanges(new CatalogChangesDataStub().withChanges(...(options.changes ?? []))),
  );
}
