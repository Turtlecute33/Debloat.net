<template>
  <div>
    <IconButton
      :text="isCopied ? 'Copied' : 'Copy'"
      icon-name="copy"
      @click="copyCode"
    />
    <CopyStatus :is-copied="isCopied" />
  </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import { injectKey } from '@/presentation/injectionSymbols';
import CopyStatus from './CopyStatus.vue';
import IconButton from './IconButton.vue';
import { useCopyFeedback } from './UseCopyFeedback';

export default defineComponent({
  components: {
    CopyStatus,
    IconButton,
  },
  setup() {
    const clipboard = injectKey((keys) => keys.useClipboard);
    const { dialog } = injectKey((keys) => keys.useDialog);
    const { currentCode } = injectKey((keys) => keys.useCurrentCode);

    const { isCopied, copyWithFeedback } = useCopyFeedback(clipboard, dialog);

    async function copyCode() {
      await copyWithFeedback(currentCode.value);
    }

    return {
      isCopied,
      copyCode,
    };
  },
});
</script>
