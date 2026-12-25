<template>
  <div class="container" :class="{ 'has-code': hasCode }">
    <!-- Also shown without code: opening a saved script is a way to start. -->
    <OpenSavedScriptButton class="code-button open-button" />
    <template v-if="hasCode">
      <CodeCopyButton class="code-button" />
      <CodeSaveButton class="code-button" />
    </template>
  </div>
</template>

<script lang="ts">
import {
  defineComponent, computed,
} from 'vue';
import { injectKey } from '@/presentation/injectionSymbols';
import CodeCopyButton from './CodeCopyButton.vue';
import OpenSavedScriptButton from './Restore/OpenSavedScriptButton.vue';
import CodeSaveButton from './Save/CodeSaveButton.vue';

export default defineComponent({
  components: {
    CodeCopyButton,
    CodeSaveButton,
    OpenSavedScriptButton,
  },
  setup() {
    const { currentCode } = injectKey((keys) => keys.useCurrentCode);

    const hasCode = computed<boolean>(() => currentCode.value.length > 0);

    return {
      hasCode,
    };
  },
});
</script>

<style scoped lang="scss">
@use "@/presentation/assets/styles/main" as *;

.container {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/*
  Three buttons with text do not fit beside the file name, so this one shows only its icon once
  there is code. The text stays in the page as the name of the button for screen readers.
*/
.has-code .open-button :deep(.button__text) {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
