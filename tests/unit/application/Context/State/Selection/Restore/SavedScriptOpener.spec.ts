import { describe, it, expect } from 'vitest';
import { openSavedScript } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import type { CatalogHistory } from '@/application/Context/State/Selection/Restore/SavedScriptCatalogDetector';
import { parseCatalogChanges, type CatalogChanges } from '@/application/Context/State/Selection/Restore/CatalogChanges';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { ApplicationStub } from '@tests/unit/shared/Stubs/ApplicationStub';
import { CatalogChangesDataStub } from '@tests/unit/shared/Stubs/CatalogChangesDataStub';
import { CategoryCollectionStub } from '@tests/unit/shared/Stubs/CategoryCollectionStub';
import { RestorePlanStub } from '@tests/unit/shared/Stubs/RestorePlanStub';
import { SavedScriptStub } from '@tests/unit/shared/Stubs/SavedScriptStub';

type Utilities = NonNullable<Parameters<typeof openSavedScript>[3]>;

describe('openSavedScript', () => {
  it('creates a plan with the detected catalog', async () => {
    // arrange
    const collections = [OperatingSystem.macOS, OperatingSystem.Linux]
      .map((os) => new CategoryCollectionStub().withOs(os));
    const changesByOs = new Map<OperatingSystem, CatalogChanges>(
      collections.map(({ os }) => [os, parseCatalogChanges(new CatalogChangesDataStub())]),
    );
    const savedScript = new SavedScriptStub();
    const expectedPlan = new RestorePlanStub();
    let detectorInput: readonly CatalogHistory[] = [];
    // act
    const outcome = await openSavedScript(
      'file text',
      new ApplicationStub().withCollections(...collections),
      OperatingSystem.Linux,
      createUtilities({
        parseSavedScript: (text) => (text === 'file text' ? savedScript : undefined),
        loadCatalogChanges: (os) => Promise.resolve(changesByOs.get(os)!),
        detectCatalog: (script, catalogs, currentOs) => {
          detectorInput = catalogs;
          return script === savedScript && currentOs === OperatingSystem.Linux
            ? catalogs[1]
            : undefined;
        },
        createRestorePlan: (script, collection, changes) => {
          const isExpected = script === savedScript
            && collection === collections[1]
            && changes === changesByOs.get(OperatingSystem.Linux);
          return isExpected ? expectedPlan : new RestorePlanStub();
        },
      }),
    );
    // assert
    expect(outcome.plan).to.equal(expectedPlan);
    expect(detectorInput.map(({ collection }) => collection)).to.deep.equal(collections);
  });
  describe('reports what went wrong', () => {
    const testScenarios: Record<string, {
      readonly utilities: Partial<Utilities>;
      readonly expectedError: string;
    }> = {
      'file has no section': {
        utilities: { parseSavedScript: () => undefined },
        expectedError: 'NoKnownScript',
      },
      'no catalog knows the names': {
        utilities: { detectCatalog: () => undefined },
        expectedError: 'NoKnownScript',
      },
      'changes cannot be downloaded': {
        utilities: { loadCatalogChanges: () => Promise.reject(new Error('network')) },
        expectedError: 'CatalogChangesLoadError',
      },
    };
    Object.entries(testScenarios).forEach(([description, { utilities, expectedError }]) => {
      it(description, async () => {
        // act
        const outcome = await openSavedScript(
          'text',
          new ApplicationStub().withCollection(new CategoryCollectionStub()),
          OperatingSystem.Linux,
          createUtilities(utilities),
        );
        // assert
        expect(outcome).to.deep.equal({ errorType: expectedError });
      });
    });
  });
});

function createUtilities(utilities: Partial<Utilities>): Utilities {
  return {
    parseSavedScript: () => new SavedScriptStub(),
    loadCatalogChanges: () => Promise.resolve(parseCatalogChanges(new CatalogChangesDataStub())),
    detectCatalog: (_, catalogs) => catalogs[0],
    createRestorePlan: () => new RestorePlanStub(),
    ...utilities,
  };
}
