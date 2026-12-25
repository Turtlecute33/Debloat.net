import { describe, it, expect } from 'vitest';
import { useCopyFeedback } from '@/presentation/components/Code/CodeButtons/UseCopyFeedback';
import type { Clipboard } from '@/presentation/components/Shared/Hooks/Clipboard/Clipboard';
import type { LifecycleHook } from '@/presentation/components/Shared/Hooks/Common/LifecycleHook';
import { ClipboardStub } from '@tests/unit/shared/Stubs/ClipboardStub';
import { DialogStub } from '@tests/unit/shared/Stubs/DialogStub';
import { LifecycleHookStub } from '@tests/unit/shared/Stubs/LifecycleHookStub';
import { TimerStub } from '@tests/unit/shared/Stubs/TimerStub';

const COPIED_STATE_DURATION_IN_MS = 2000;

describe('useCopyFeedback', () => {
  it('copies the given text', async () => {
    // arrange
    const expectedText = 'text to copy';
    const clipboard = new ClipboardStub();
    const { copyWithFeedback } = createFeedback({ clipboard });
    // act
    await copyWithFeedback(expectedText);
    // assert
    expect(clipboard.callHistory).to.have.lengthOf(1);
    expect(clipboard.callHistory[0].args).to.deep.equal([expectedText]);
  });
  describe('successful copy', () => {
    it('starts as not copied', () => {
      // act
      const { isCopied } = createFeedback();
      // assert
      expect(isCopied.value).to.equal(false);
    });
    it('is copied right after the copy', async () => {
      // arrange
      const dialog = new DialogStub();
      const { isCopied, copyWithFeedback } = createFeedback({ dialog });
      // act
      await copyWithFeedback('text');
      // assert
      expect(isCopied.value).to.equal(true);
      expect(dialog.callHistory).to.have.lengthOf(0);
    });
    it('is no longer copied after the delay', async () => {
      // arrange
      const timer = new TimerStub();
      const { isCopied, copyWithFeedback } = createFeedback({ timer });
      // act
      await copyWithFeedback('text');
      timer.tickNext(COPIED_STATE_DURATION_IN_MS);
      // assert
      expect(isCopied.value).to.equal(false);
    });
    it('starts the delay again on a second copy', async () => {
      // arrange
      const timer = new TimerStub();
      const { isCopied, copyWithFeedback } = createFeedback({ timer });
      // act
      await copyWithFeedback('text');
      timer.tickNext(COPIED_STATE_DURATION_IN_MS - 1);
      await copyWithFeedback('text');
      timer.tickNext(COPIED_STATE_DURATION_IN_MS - 1);
      // assert
      expect(isCopied.value).to.equal(true);
    });
    it('stops the delay on teardown', async () => {
      // arrange
      const teardownHook = new LifecycleHookStub();
      const { isCopied, copyWithFeedback } = createFeedback({
        onTeardown: teardownHook.getHook(),
      });
      // act
      await copyWithFeedback('text');
      teardownHook.executeAllCallbacks();
      // assert
      expect(isCopied.value).to.equal(false);
    });
  });
  describe('failed copy', () => {
    it('shows an error dialog with a hint to copy by hand', async () => {
      // arrange
      const errorMessage = 'injected refusal';
      const dialog = new DialogStub();
      const { copyWithFeedback } = createFeedback({
        clipboard: createFailingClipboard(errorMessage),
        dialog,
      });
      // act
      await copyWithFeedback('text');
      // assert
      expect(dialog.callHistory.map((call) => call.methodName)).to.deep.equal(['showError']);
      const [, message] = dialog.callHistory[0].args;
      expect(message).to.include('Select the code by hand');
      expect(message).to.include(errorMessage);
    });
    it('is not copied', async () => {
      // arrange
      const { isCopied, copyWithFeedback } = createFeedback({
        clipboard: createFailingClipboard('injected refusal'),
      });
      // act
      await copyWithFeedback('text');
      // assert
      expect(isCopied.value).to.equal(false);
    });
  });
});

function createFailingClipboard(errorMessage: string): Clipboard {
  return {
    copyText: () => Promise.reject(new Error(errorMessage)),
  };
}

function createFeedback(options?: {
  readonly clipboard?: Clipboard,
  readonly dialog?: DialogStub,
  readonly timer?: TimerStub,
  readonly onTeardown?: LifecycleHook,
}) {
  return useCopyFeedback(
    options?.clipboard ?? new ClipboardStub(),
    options?.dialog ?? new DialogStub(),
    options?.timer ?? new TimerStub(),
    options?.onTeardown ?? new LifecycleHookStub().getHook(),
  );
}
