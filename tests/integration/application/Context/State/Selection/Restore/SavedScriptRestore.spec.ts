import { describe, it, expect } from 'vitest';
import { loadApplicationComposite } from '@/application/Application/Loader/CompositeApplicationLoader';
import { loadCatalogChanges } from '@/application/Application/Loader/Collections/DataProvider/CatalogChangesLoader';
import { CategoryCollectionState } from '@/application/Context/State/CategoryCollectionState';
import { applyRestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanApplier';
import { createRestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanner';
import { openSavedScript } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { expectExists } from '@tests/shared/Assertions/ExpectExists';
import { formatAssertionMessage } from '@tests/shared/FormatAssertionMessage';
import { BASE_APP_COMPILATION_TIMEOUT_MS } from '@tests/shared/TestTiming';
import { getBaselineScripts } from '../../../../collections/BaselineScripts';

describe('restoring a saved script', () => {
  const application = loadApplicationComposite();
  describe('finds the system of a file that has only names shared by macOS and Linux', () => {
    const { Windows, macOS, Linux } = OperatingSystem;
    const collections = [macOS, Linux].map((os) => application.getCollection(os));
    const [macOsNames, linuxNames] = collections.map(
      (collection) => new Set(collection.getAllScripts().map((script) => script.name)),
    );
    collections.forEach((collection) => {
      [Windows, macOS, Linux].forEach((osOnScreen) => {
        it(`${OperatingSystem[collection.os]} file, ${OperatingSystem[osOnScreen]} on screen`, async () => {
          // arrange
          const sharedScripts = collection.getAllScripts()
            .filter(({ name }) => macOsNames.has(name) && linuxNames.has(name));
          const savedState = new CategoryCollectionState(collection);
          savedState.selection.scripts.processChanges({
            changes: sharedScripts.map((script) => ({
              scriptId: script.executableId,
              newStatus: { isSelected: true, isReverted: false },
            })),
          });
          // act
          const { plan } = await openSavedScript(savedState.code.current, application, osOnScreen);
          // assert
          expect(sharedScripts).to.not.have.lengthOf(0);
          expect(plan?.os).to.equal(collection.os);
        });
      });
    });
  });
  describe('lists only what is new since the version of a file from the day of a release', () => {
    const newInV0150 = 'Disable Next.js telemetry';
    [
      { version: '0.14.0', isNew: true },
      { version: '0.16.3', isNew: false },
    ].forEach(({ version, isNew }) => {
      application.collections.forEach((collection) => {
        it(`${OperatingSystem[collection.os]}, v${version}`, async () => {
          // arrange
          const changes = await loadCatalogChanges(collection.os);
          const savedScript = {
            language: collection.scriptMetadata.language,
            version,
            date: new Date('2026-11-09T20:00:00Z'),
            headings: [{ name: 'Not in the catalog', isReverted: false }],
          };
          // act
          const plan = createRestorePlan(savedScript, collection, changes);
          // assert
          expect(plan.addedSince.some(({ name }) => name === newInV0150)).to.equal(isNew);
        });
      });
    });
  });
  application.collections.forEach((collection) => {
    describe(OperatingSystem[collection.os], () => {
      [0, 1].forEach((revertedRemainder) => {
        it(`gives back the same script with every tweak, reverting half of them: ${revertedRemainder + 1}`, {
          timeout: BASE_APP_COMPILATION_TIMEOUT_MS,
        }, async () => {
          // arrange
          const savedState = new CategoryCollectionState(collection);
          savedState.selection.scripts.processChanges({
            changes: collection.getAllScripts().map((script, index) => ({
              scriptId: script.executableId,
              newStatus: {
                isSelected: true,
                isReverted: index % 2 === revertedRemainder && script.canRevert(),
              },
            })),
          });
          const savedCode = savedState.code.current;
          const newState = new CategoryCollectionState(collection);
          newState.selection.scripts.selectAll(); // Differs in order and revert state
          // act
          const { plan } = await openSavedScript(savedCode, application, OperatingSystem.Windows);
          expectExists(plan);
          applyRestorePlan(plan, [], newState.selection.scripts);
          // assert
          expect(plan.os).to.equal(collection.os);
          expect(plan.unavailable).to.have.lengthOf(0);
          expect(plan.revertUnavailable).to.have.lengthOf(0);
          expect(newState.code.current === savedCode).to.equal(true);
        });
      });
      it('explains every script of v0.14.0 that is gone', async () => {
        // arrange
        const baselineNames = [...getBaselineScripts(collection.os).keys()];
        // act
        const plan = createRestorePlan(
          {
            language: collection.scriptMetadata.language,
            date: new Date('2026-11-09T16:00:00Z'),
            headings: baselineNames.map((name) => ({ name, isReverted: false })),
          },
          collection,
          await loadCatalogChanges(collection.os),
        );
        // assert
        const unexplained = plan.unavailable.filter(({ reason }) => !reason);
        expect(unexplained, formatAssertionMessage([
          'These names are lost without a reason:',
          ...unexplained.map(({ name }) => `- ${name}`),
        ])).to.have.lengthOf(0);
        expect(plan.restored).to.not.have.lengthOf(0);
      });
    });
  });
});
