import { describe, it, expect } from 'vitest';
import {
  followRenames, getChangesSince, parseCatalogChanges, PresetDropLevel, toCalendarDay,
} from '@/application/Context/State/Selection/Restore/CatalogChanges';
import { Version } from '@/domain/Version';
import { CatalogChangesDataStub } from '@tests/unit/shared/Stubs/CatalogChangesDataStub';

describe('CatalogChanges', () => {
  describe('parseCatalogChanges', () => {
    it('reads every kind of change', () => {
      // arrange
      const data = new CatalogChangesDataStub().withChanges({
        date: '2026-02-03',
        version: 'v1.2.3',
        added: [{ name: 'added', recommend: 'strict' }, { name: 'added without preset' }],
        renamed: [{ from: 'old', to: 'new' }],
        removed: [{ name: 'removed', reason: 'removal reason' }],
        leftPresets: [{ name: 'left', reason: 'left reason' }],
        levelChanged: [{
          name: 'dropped', from: 'standard', to: 'strict', reason: 'drop reason',
        }],
      });
      // act
      const { baselineDay, changeSets } = parseCatalogChanges(data);
      // assert
      expect(baselineDay).to.equal('2026-01-01');
      expect(changeSets).to.deep.equal([{
        day: '2026-02-03',
        version: new Version('1.2.3'),
        added: ['added', 'added without preset'],
        renamed: new Map([['old', 'new']]),
        removed: new Map([['removed', 'removal reason']]),
        presetDrops: [
          { name: 'left', newLevel: PresetDropLevel.None, reason: 'left reason' },
          { name: 'dropped', newLevel: PresetDropLevel.Strict, reason: 'drop reason' },
        ],
      }]);
    });
    it('does not treat a script that joins a higher preset as a drop', () => {
      // arrange
      const data = new CatalogChangesDataStub().withChanges({
        date: '2026-02-03',
        levelChanged: [
          { name: 'a', from: 'none', to: 'strict' },
          { name: 'b', from: 'strict', to: 'standard' },
          { name: 'c', from: 'none', to: 'standard' },
        ],
      });
      // act
      const { changeSets } = parseCatalogChanges(data);
      // assert
      expect(changeSets[0].presetDrops).to.have.lengthOf(0);
    });
    it('reads dates without quotes, which the YAML loader converts', () => {
      // arrange
      const data = new CatalogChangesDataStub().withChanges({ date: new Date('2026-02-03') });
      // act
      const { changeSets } = parseCatalogChanges(data);
      // assert
      expect(changeSets[0].day).to.equal('2026-02-03');
    });
    it('throws for an invalid date', () => {
      // arrange
      const data = new CatalogChangesDataStub().withChanges({ date: '3 Feb 2026' });
      // act
      const act = () => parseCatalogChanges(data);
      // assert
      expect(act).to.throw('Invalid date in catalog changes: "3 Feb 2026".');
    });
    it('does not require a version', () => {
      // arrange
      const data = new CatalogChangesDataStub().withChanges({ date: '2026-02-03' });
      // act
      const { changeSets } = parseCatalogChanges(data);
      // assert
      expect(changeSets[0].version).to.equal(undefined);
    });
    describe('throws for an invalid version', () => {
      [
        '1.2.3', 'v1.2', 'v1.2.3-beta', ' v1.2.3', '',
        1.2, null, // The YAML loader gives these for `version: 1.2` and `version:`
      ].forEach((version) => {
        it(`${JSON.stringify(version)}`, () => {
          // arrange
          const data = new CatalogChangesDataStub().withChanges({
            date: '2026-02-03', version: version as string,
          });
          // act
          const act = () => parseCatalogChanges(data);
          // assert
          expect(act).to.throw(`Invalid version in catalog changes: "${version}".`);
        });
      });
    });
  });
  describe('followRenames', () => {
    const { changeSets } = parseCatalogChanges(new CatalogChangesDataStub().withChanges(
      { date: '2026-02-01', renamed: [{ from: 'a', to: 'b' }, { from: 'x', to: 'y' }, { from: 'y', to: 'x' }] },
      { date: '2026-02-02', renamed: [{ from: 'b', to: 'c' }, { from: 'one', to: 'two' }] },
      { date: '2026-02-03', renamed: [{ from: 'two', to: 'one' }] },
    ));
    const testScenarios: Record<string, readonly [name: string, expected: string]> = {
      'name without a rename': ['other', 'other'],
      'chain of renames': ['a', 'c'],
      'starts in the middle of a chain': ['b', 'c'],
      'rename that was undone': ['one', 'one'],
      'swapped names, first': ['x', 'y'],
      'swapped names, second': ['y', 'x'],
    };
    Object.entries(testScenarios).forEach(([description, [name, expected]]) => {
      it(description, () => {
        // act
        const actual = followRenames(name, changeSets);
        // assert
        expect(actual).to.equal(expected);
      });
    });
  });
  describe('getChangesSince', () => {
    const [dayBefore, day, dayAfter] = ['2026-02-01', '2026-02-02', '2026-02-03'];
    const testScenarios: Record<string, {
      readonly savedVersion: string | undefined;
      readonly changeVersion: string | undefined;
      readonly expectedDays: readonly string[];
    }> = {
      'no versions: includes the given day': {
        savedVersion: undefined, changeVersion: undefined, expectedDays: [day, dayAfter],
      },
      'file without a version: includes the given day': {
        savedVersion: undefined, changeVersion: 'v1.10.0', expectedDays: [day, dayAfter],
      },
      'change without a version: includes the given day': {
        savedVersion: '1.10.0', changeVersion: undefined, expectedDays: [day, dayAfter],
      },
      'older file: includes the given day': {
        savedVersion: '1.9.9', changeVersion: 'v1.10.0', expectedDays: [day, dayAfter],
      },
      'file of the same version: skips the given day': {
        savedVersion: '1.10.0', changeVersion: 'v1.10.0', expectedDays: [dayAfter],
      },
      'file of a later version: skips the given day': {
        savedVersion: '1.10.1', changeVersion: 'v1.10.0', expectedDays: [dayAfter],
      },
    };
    Object.entries(testScenarios).forEach(([description, {
      savedVersion, changeVersion, expectedDays,
    }]) => {
      it(description, () => {
        // arrange
        const changes = parseCatalogChanges(new CatalogChangesDataStub().withChanges(
          { date: dayBefore },
          { date: day, version: changeVersion },
          { date: dayAfter, version: 'v0.0.1' }, // A later day is enough, whatever the versions say
        ));
        // act
        const actual = getChangesSince(
          day,
          savedVersion ? new Version(savedVersion) : undefined,
          changes,
        );
        // assert
        expect(actual.map((changeSet) => changeSet.day)).to.deep.equal(expectedDays);
      });
    });
    it('includes an earlier change that was published with a later version than the file', () => {
      // arrange
      const changes = parseCatalogChanges(new CatalogChangesDataStub().withChanges(
        { date: '2026-01-31' }, // No version: only the day can decide
        { date: dayBefore, version: 'v1.10.0' },
      ));
      // act
      const actual = getChangesSince(day, new Version('1.9.9'), changes);
      // assert
      expect(actual.map((changeSet) => changeSet.day)).to.deep.equal([dayBefore]);
    });
  });
  it('toCalendarDay uses UTC like the date in the file', () => {
    // act
    const day = toCalendarDay(new Date('Tue, 10 Nov 2026 23:59:59 GMT'));
    // assert
    expect(day).to.equal('2026-11-10');
  });
});
