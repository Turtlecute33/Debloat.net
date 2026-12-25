<template>
  <div>
    <IconButton
      :class="{ 'icon-only': iconOnly }"
      text="Open saved script"
      icon-name="folder-open"
      title="Open saved script"
      @click="chooseFile"
    />
    <input
      ref="fileInput"
      type="file"
      accept=".bat,.cmd,.sh,.txt"
      aria-label="Saved script"
      hidden
      @change="openChosenFile"
    >
    <RestorePreviewDialog
      v-if="plan"
      v-model="isPreviewVisible"
      :plan="plan"
      @confirm="restore"
    />
    <!-- Closing the dialog returns focus to the button, so only this tells what happened. -->
    <span role="status" class="status">{{ status }}</span>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, shallowRef } from 'vue';
import { injectKey } from '@/presentation/injectionSymbols';
import type { RestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanner';
import type { ExecutableId } from '@/domain/Executables/Identifiable';
import IconButton from '../IconButton.vue';
import { createOpenScriptErrorDialog } from './OpenScriptErrorDialog';
import RestorePreviewDialog from './RestorePreviewDialog.vue';

export default defineComponent({
  components: {
    IconButton,
    RestorePreviewDialog,
  },
  props: {
    iconOnly: {
      type: Boolean,
      default: false,
    },
  },
  setup() {
    const { openFile, restoreSelection } = injectKey((keys) => keys.useSavedScriptRestore);
    const { dialog } = injectKey((keys) => keys.useDialog);

    const fileInput = shallowRef<HTMLInputElement>();
    const plan = shallowRef<RestorePlan>();
    const isPreviewVisible = ref(false);
    const status = ref('');

    function chooseFile() {
      fileInput.value?.click();
    }

    async function openChosenFile() {
      const input = fileInput.value;
      const file = input?.files?.[0];
      if (!input || !file) {
        return;
      }
      input.value = ''; // Otherwise choosing the same file again does nothing
      status.value = '';
      const outcome = await openFile(file);
      if (!outcome.plan) {
        dialog.showError(...createOpenScriptErrorDialog(outcome.errorType));
        return;
      }
      plan.value = outcome.plan;
      isPreviewVisible.value = true;
    }

    function restore(addedScriptIds: readonly ExecutableId[]) {
      if (!plan.value) {
        return;
      }
      restoreSelection(plan.value, addedScriptIds);
      isPreviewVisible.value = false;
      status.value = 'Selection restored';
    }

    return {
      fileInput,
      plan,
      isPreviewVisible,
      status,
      chooseFile,
      openChosenFile,
      restore,
    };
  },
});
</script>

<style scoped lang="scss">
@mixin visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/*
  The text stays in the page as the name of the button for screen readers. The class is on the
  button itself, because the dialog is also inside this component and its buttons need their text.
*/
.icon-only :deep(.button__text) {
  @include visually-hidden;
}

.status {
  @include visually-hidden;
}
</style>
