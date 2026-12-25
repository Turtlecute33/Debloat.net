import { describe, it, expect } from 'vitest';
import { MaxSavedScriptMegabytes, useSavedScriptRestore, type SavedScriptFile } from '@/presentation/components/Shared/Hooks/UseSavedScriptRestore';
import type { SavedScriptOpener } from '@/application/Context/State/Selection/Restore/SavedScriptOpener';
import type { RestorePlanApplier } from '@/application/Context/State/Selection/Restore/RestorePlanApplier';
import { OperatingSystem } from '@/domain/OperatingSystem';
import { ApplicationContextStub } from '@tests/unit/shared/Stubs/ApplicationContextStub';
import { ApplicationStub } from '@tests/unit/shared/Stubs/ApplicationStub';
import { CategoryCollectionStateStub } from '@tests/unit/shared/Stubs/CategoryCollectionStateStub';
import { RestorePlanStub } from '@tests/unit/shared/Stubs/RestorePlanStub';
import { UseCollectionStateStub } from '@tests/unit/shared/Stubs/UseCollectionStateStub';

describe('useSavedScriptRestore', () => {
  describe('openFile', () => {
    it('opens the text of the file with the current state', async () => {
      // arrange
      const application = new ApplicationStub();
      const expectedPlan = new RestorePlanStub();
      const calls = new Array<Parameters<SavedScriptOpener>>();
      const { openFile } = useSavedScriptRestore(
        new UseCollectionStateStub()
          .withState(new CategoryCollectionStateStub().withOs(OperatingSystem.macOS))
          .get(),
        application,
        (...args) => {
          calls.push(args);
          return Promise.resolve({ plan: expectedPlan });
        },
      );
      // act
      const outcome = await openFile(createFile({ text: () => Promise.resolve('file text') }));
      // assert
      expect(outcome.plan).to.equal(expectedPlan);
      expect(calls).to.deep.equal([['file text', application, OperatingSystem.macOS]]);
    });
    it('does not read a file that is too large', async () => {
      // arrange
      let isRead = false;
      const { openFile } = createHook();
      // act
      const outcome = await openFile(createFile({
        size: MaxSavedScriptMegabytes * 1024 * 1024 + 1,
        text: () => {
          isRead = true;
          return Promise.resolve('');
        },
      }));
      // assert
      expect(outcome).to.deep.equal({ errorType: 'FileTooLarge' });
      expect(isRead).to.equal(false);
    });
    it('reports a file that cannot be read', async () => {
      // arrange
      const { openFile } = createHook();
      // act
      const outcome = await openFile(createFile({
        text: () => Promise.reject(new Error('NotReadableError')),
      }));
      // assert
      expect(outcome).to.deep.equal({ errorType: 'FileReadError' });
    });
  });
  it('restoreSelection switches the system before it changes the selection', () => {
    // arrange
    const context = new ApplicationContextStub()
      .withState(new CategoryCollectionStateStub().withOs(OperatingSystem.Windows));
    const plan = new RestorePlanStub().with({ os: OperatingSystem.Linux });
    const calls = new Array<Parameters<RestorePlanApplier>>();
    const { restoreSelection } = useSavedScriptRestore(
      new UseCollectionStateStub().withContext(context).get(),
      new ApplicationStub(),
      undefined,
      (...args) => calls.push(args),
    );
    // act
    restoreSelection(plan, ['new script']);
    // assert
    expect(context.state.os).to.equal(OperatingSystem.Linux);
    expect(calls).to.have.lengthOf(1);
    const [actualPlan, actualIds, actualSelection] = calls[0];
    expect(actualPlan).to.equal(plan);
    expect(actualIds).to.deep.equal(['new script']);
    expect(actualSelection).to.equal(context.state.selection.scripts);
  });
});

function createHook() {
  return useSavedScriptRestore(new UseCollectionStateStub().get(), new ApplicationStub());
}

function createFile(file: Partial<SavedScriptFile>): SavedScriptFile {
  return {
    size: 10,
    text: () => Promise.resolve(''),
    ...file,
  };
}
