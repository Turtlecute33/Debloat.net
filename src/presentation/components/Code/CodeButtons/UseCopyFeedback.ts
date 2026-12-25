import { onBeforeUnmount, ref, shallowReadonly } from 'vue';
import { PlatformTimer } from '@/application/Common/Timing/PlatformTimer';
import type { TimeoutType, Timer } from '@/application/Common/Timing/Timer';
import type { Dialog } from '@/presentation/common/Dialog';
import type { Clipboard } from '@/presentation/components/Shared/Hooks/Clipboard/Clipboard';
import type { LifecycleHook } from '@/presentation/components/Shared/Hooks/Common/LifecycleHook';

const CopiedStateDurationInMs = 2000;

/**
 * Copies text and tells the user the result: `isCopied` is `true` for a moment after a successful
 * copy, and a failed one shows an error dialog.
 */
export function useCopyFeedback(
  clipboard: Clipboard,
  dialog: Dialog,
  timer: Timer = PlatformTimer,
  onTeardown: LifecycleHook = onBeforeUnmount,
) {
  const isCopied = ref(false);

  let resetTimeout: TimeoutType | undefined;

  function resetCopied() {
    isCopied.value = false;
    if (resetTimeout !== undefined) {
      timer.clearTimeout(resetTimeout);
      resetTimeout = undefined;
    }
  }

  async function copyWithFeedback(text: string): Promise<void> {
    try {
      await clipboard.copyText(text);
    } catch (error) {
      resetCopied();
      dialog.showError(
        'Error Copying Code',
        [
          'The code could not be copied to the clipboard.',
          'Select the code by hand and copy it instead.',
          `Technical Details: ${error.message}`,
        ].join('\n\n'),
      );
      return;
    }
    resetCopied();
    isCopied.value = true;
    resetTimeout = timer.setTimeout(resetCopied, CopiedStateDurationInMs);
  }

  onTeardown(() => resetCopied());

  return {
    isCopied: shallowReadonly(isCopied),
    copyWithFeedback,
  };
}
