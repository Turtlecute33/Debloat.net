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
