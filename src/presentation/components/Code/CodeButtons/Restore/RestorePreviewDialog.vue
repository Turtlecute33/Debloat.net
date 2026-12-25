<template>
  <ModalDialog
    :model-value="modelValue"
    aria-label="Open saved script"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <section class="preview">
      <h2 class="preview__title">
        Open saved script
      </h2>
      <p>{{ summary }}</p>
      <RestorePreviewGroup
        v-if="plan.leftPresets.length > 0"
        title="No longer in a preset"
        :count="plan.leftPresets.length"
        description="They stay selected. Check whether you still want them."
      >
        <RestorePreviewItem
          v-for="{ script, reason } of plan.leftPresets"
          :key="script.executableId"
          :name="getPlainName(script)"
          :note="reason"
        />
      </RestorePreviewGroup>
      <RestorePreviewGroup
        v-if="plan.movedToStrict.length > 0"
        title="Moved from Standard to Strict"
        :count="plan.movedToStrict.length"
        description="They stay selected. Check whether you still want them."
      >
        <RestorePreviewItem
          v-for="{ script, reason } of plan.movedToStrict"
          :key="script.executableId"
          :name="getPlainName(script)"
          :note="reason"
        />
      </RestorePreviewGroup>
      <RestorePreviewGroup
        v-if="plan.unavailable.length > 0"
        title="No longer available"
        :count="plan.unavailable.length"
        :description="unavailableDescription"
      >
        <RestorePreviewItem
          v-for="{ name, reason } of shownUnavailable"
          :key="name"
          :name="shorten(name)"
          :note="reason"
        />
        <RestorePreviewItem
          v-if="totalHiddenUnavailable > 0"
          :name="`and ${totalHiddenUnavailable} more`"
        />
      </RestorePreviewGroup>
      <RestorePreviewGroup
        v-if="plan.revertUnavailable.length > 0"
        title="Cannot be reverted anymore"
        :count="plan.revertUnavailable.length"
        description="They are left out, because selecting them would apply them instead."
      >
        <RestorePreviewItem
          v-for="script of plan.revertUnavailable"
          :key="script.executableId"
          :name="getPlainName(script)"
        />
      </RestorePreviewGroup>
      <RestorePreviewGroup
        v-if="renamed.length > 0"
        title="Renamed"
        :count="renamed.length"
        :starts-closed="renamed.length > MaxInitiallyShownItems"
      >
        <RestorePreviewItem
          v-for="{ script, previousName } of renamed"
          :key="previousName"
          :name="getPlainName(script)"
          :note="`Before: ${previousName}`"
        />
      </RestorePreviewGroup>
      <RestorePreviewGroup
        v-if="plan.addedSince.length > 0"
        title="New since then"
        :count="plan.addedSince.length"
        :description="addedDescription"
        :starts-closed="plan.addedSince.length > MaxInitiallyShownItems"
      >
        <RestorePreviewItem
          v-for="script of plan.addedSince"
          :key="script.executableId"
          :name="getPlainName(script)"
          :note="getPresetName(script)"
          :label-for="getCheckboxId(script)"
        >
          <template #control>
            <SelectionCheckbox
              :input-id="getCheckboxId(script)"
              :checked="chosenIds.has(script.executableId)"
              :accessible-label="`Also select ${getPlainName(script)} (${getPresetName(script)})`"
              @change="chooseAddedScript(script, $event)"
            />
          </template>
        </RestorePreviewItem>
      </RestorePreviewGroup>
      <p>
        <template v-if="canRestore">
          This replaces your current {{ osName }} selection.
        </template>
        The file is only read in your browser. It is not uploaded.
      </p>
      <div class="preview__actions">
        <FlatButton
          label="Cancel"
          @click="$emit('update:modelValue', false)"
        />
        <IconButton
          v-if="canRestore"
          text="Restore selection"
          icon-name="square-check"
          primary
          @click="$emit('confirm', [...chosenIds])"
        />
      </div>
    </section>
  </ModalDialog>
</template>

<script lang="ts">
import {
  computed, defineComponent, ref, useId, watch, type PropType,
} from 'vue';
import type { RestorePlan } from '@/application/Context/State/Selection/Restore/RestorePlanner';
import type { ExecutableId } from '@/domain/Executables/Identifiable';
import type { Script } from '@/domain/Executables/Script/Script';
import { RecommendationLevel } from '@/domain/Executables/Script/RecommendationLevel';
import { getOperatingSystemDisplayName } from '@/presentation/components/Shared/OperatingSystemNames';
import { removeMarkdownFormatting } from '@/presentation/components/Scripts/View/Content/Markdown/RemoveMarkdownFormatting';
import SelectionCheckbox from '@/presentation/components/Scripts/View/Selection/SelectionCheckbox.vue';
import FlatButton from '@/presentation/components/Shared/FlatButton.vue';
import ModalDialog from '@/presentation/components/Shared/Modal/ModalDialog.vue';
import IconButton from '../IconButton.vue';
import RestorePreviewGroup from './RestorePreviewGroup.vue';
import RestorePreviewItem from './RestorePreviewItem.vue';

const MaxInitiallyShownItems = 5;

// The names come from the file, which can hold any amount of text
const MaxUnavailableItems = 100;
const MaxNameLength = 200;

export default defineComponent({
  components: {
    ModalDialog,
    FlatButton,
    IconButton,
    RestorePreviewGroup,
    RestorePreviewItem,
    SelectionCheckbox,
  },
  props: {
    modelValue: {
      type: Boolean,
      required: true,
    },
    plan: {
      type: Object as PropType<RestorePlan>,
      required: true,
    },
  },
  emits: {
    /* eslint-disable @typescript-eslint/no-unused-vars */
    'update:modelValue': (isOpen: boolean) => true,
    confirm: (addedScriptIds: readonly ExecutableId[]) => true,
    /* eslint-enable @typescript-eslint/no-unused-vars */
  },
  setup(props) {
    const idPrefix = useId();
    const chosenIds = ref<ReadonlySet<ExecutableId>>(new Set());
    watch(() => props.plan, () => {
      chosenIds.value = new Set();
    });

    const osName = computed(() => getOperatingSystemDisplayName(props.plan.os));

    const summary = computed(() => {
      const {
        savedDate, savedVersion, restored, unavailable, revertUnavailable,
      } = props.plan;
      // Counts names, because two tweaks in the file can be one tweak now
      const totalRestored = restored.flatMap(({ savedNames }) => savedNames).length;
      const total = totalRestored + unavailable.length + revertUnavailable.length;
      const date = savedDate ? ` from ${formatDate(savedDate)}` : '';
      const version = savedVersion ? ` (v${savedVersion})` : '';
      return `${osName.value} script${date}${version}. `
        + `${totalRestored} of ${total} ${total === 1 ? 'tweak' : 'tweaks'} can be restored.`;
    });

    const renamed = computed(() => props.plan.restored.flatMap(
      ({ script, savedNames }) => savedNames
        .filter((name) => name !== script.name)
        .map((previousName) => ({ script, previousName })),
    ));

    const shownUnavailable = computed(() => props.plan.unavailable.slice(0, MaxUnavailableItems));

    const unavailableDescription = computed(() => {
      if (props.plan.unavailable.every(({ reason }) => reason)) {
        return undefined;
      }
      return 'This site has no record of the tweaks without a reason. They may have a new name.';
    });

    const addedDescription = computed(() => {
      const { unrecordedBefore } = props.plan;
      const instruction = 'Tick the ones that you want to add.';
      if (!unrecordedBefore) {
        return instruction;
      }
      return `${instruction} Tweaks added before ${formatDate(unrecordedBefore)} are not listed.`;
    });

    const canRestore = computed(
      () => props.plan.restored.length > 0 || chosenIds.value.size > 0,
    );

    function chooseAddedScript(script: Script, isChosen: boolean) {
      const ids = new Set(chosenIds.value);
      if (isChosen) {
        ids.add(script.executableId);
      } else {
        ids.delete(script.executableId);
      }
      chosenIds.value = ids;
    }

    function getCheckboxId(script: Script): string {
      return `${idPrefix}-${props.plan.addedSince.indexOf(script)}`;
    }

    return {
      MaxInitiallyShownItems,
      osName,
      summary,
      renamed,
      shownUnavailable,
      totalHiddenUnavailable: computed(
        () => props.plan.unavailable.length - shownUnavailable.value.length,
      ),
      unavailableDescription,
      addedDescription,
      canRestore,
      chosenIds,
      chooseAddedScript,
      getCheckboxId,
      getPlainName,
      getPresetName,
      shorten,
    };
  },
});

function getPlainName(script: Script): string {
  return removeMarkdownFormatting(script.name);
}

function getPresetName(script: Script): string {
  switch (script.level) {
    case RecommendationLevel.Standard:
      return 'Standard';
    case RecommendationLevel.Strict:
      return 'Strict';
    default:
      return 'Not in a preset';
  }
}

function shorten(text: string): string {
  return text.length > MaxNameLength ? `${text.slice(0, MaxNameLength)}...` : text;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}
</script>

<style scoped lang="scss">
@use "@/presentation/assets/styles/main" as *;

.preview {
  display: flex;
  flex-direction: column;
  gap: $spacing-absolute-large;

  p {
    margin: 0;
  }

  &__title {
    margin: 0;
    font-size: $font-size-absolute-large;
    line-height: 1.3;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
  }
}
</style>
