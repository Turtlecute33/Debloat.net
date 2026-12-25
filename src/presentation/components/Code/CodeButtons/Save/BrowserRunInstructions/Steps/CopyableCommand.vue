<template>
  <code class="copyable-command">
    <span class="dollar">$</span>
    <span ref="copyableTextHolder"><slot /></span>
    <span class="copy-action-container">
      <TooltipWrapper>
        <FlatButton
          icon="copy"
          aria-label="Copy"
          @click="copyCode"
        />
        <template #tooltip>
          {{ isCopied ? 'Copied' : 'Copy' }}
        </template>
      </TooltipWrapper>
      <CopyStatus :is-copied="isCopied" />
    </span>
  </code>
</template>

<script lang="ts">
import { defineComponent, shallowRef } from 'vue';
import TooltipWrapper from '@/presentation/components/Shared/Tooltip/TooltipWrapper.vue';
import { injectKey } from '@/presentation/injectionSymbols';
import FlatButton from '@/presentation/components/Shared/FlatButton.vue';
import CopyStatus from '../../../CopyStatus.vue';
import { useCopyFeedback } from '../../../UseCopyFeedback';

export default defineComponent({
  components: {
    TooltipWrapper,
    FlatButton,
    CopyStatus,
  },
  setup() {
    const clipboard = injectKey((keys) => keys.useClipboard);
    const { dialog } = injectKey((keys) => keys.useDialog);
    const { isCopied, copyWithFeedback } = useCopyFeedback(clipboard, dialog);

    const copyableTextHolderRef = shallowRef<HTMLElement | undefined>();

    async function copyCode() {
      const element = copyableTextHolderRef.value;
      if (!element) {
        throw new Error('Code element could not be found.');
      }
      const code = element.textContent;
      if (!code) {
        throw new Error('Code element does not contain any text.');
      }
      await copyWithFeedback(code);
    }

    return {
      isCopied,
      copyCode,
      copyableTextHolder: copyableTextHolderRef,
    };
  },
});
</script>

<style scoped lang="scss">
@use "@/presentation/assets/styles/main" as *;

.copyable-command {
  display: inline-flex;
  padding: $spacing-relative-x-small;
  font-size: $font-size-absolute-small;
  .dollar {
    margin-right: $spacing-relative-small;
    user-select: none;
  }
  .copy-action-container {
    margin-left: $spacing-relative-medium;
  }
}
</style>
