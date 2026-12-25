<template>
  <!-- Window splitter: https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/ -->
  <div
    ref="handleElementRef"
    class="handle"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    :aria-label="paneName"
    :aria-valuenow="paneWidth"
    :aria-valuemin="minPaneWidth"
    :aria-valuemax="maxPaneWidth"
    @keydown="onKeydown"
  >
    <div class="line" />
    <AppIcon
      class="icon"
      icon="left-right"
    />
    <div class="line" />
  </div>
</template>

<script lang="ts">
import { defineComponent, shallowRef } from 'vue';
import AppIcon from '@/presentation/components/Shared/Icon/AppIcon.vue';
import { useDragHandler } from './UseDragHandler';
import { useGlobalCursor } from './UseGlobalCursor';

export default defineComponent({
  components: {
    AppIcon,
  },
  props: {
    /** Name of the pane that the handle resizes, the one on its left. */
    paneName: {
      type: String,
      required: true,
    },
    /** Widths are in pixels. */
    paneWidth: {
      type: Number,
      required: true,
    },
    minPaneWidth: {
      type: Number,
      required: true,
    },
    maxPaneWidth: {
      type: Number,
      required: true,
    },
  },
  emits: {
    /* eslint-disable @typescript-eslint/no-unused-vars */
    resized: (displacementX: number) => true,
    /* eslint-enable @typescript-eslint/no-unused-vars */
  },
  setup(props, { emit }) {
    const cursorCssValue = 'ew-resize';

    const handleElementRef = shallowRef<HTMLElement | undefined>();

    const { isDragging } = useDragHandler(handleElementRef, (displacementX) => {
      emit('resized', displacementX);
    });

    useGlobalCursor(isDragging, cursorCssValue);

    const keyboardStepPx = 32;

    function onKeydown(event: KeyboardEvent) {
      const step = {
        ArrowLeft: -keyboardStepPx,
        ArrowRight: keyboardStepPx,
        Home: props.minPaneWidth - props.paneWidth,
        End: props.maxPaneWidth - props.paneWidth,
      }[event.key];
      if (step === undefined) {
        return;
      }
      event.preventDefault();
      emit('resized', step);
    }

    return {
      handleElementRef,
      isDragging,
      cursorCssValue,
      onKeydown,
    };
  },
});
</script>

<style lang="scss" scoped>
@use "@/presentation/assets/styles/main" as *;

$cursor         : v-bind(cursorCssValue);

/*
  The handle is the gap between two panes of glass. At rest it is invisible; a slim grip pill
  appears under the pointer or keyboard focus, so the seam is discoverable without drawing a line
  through the layout.
*/
.handle {
  position: relative;
  cursor: $cursor;

  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  width: 14px;
  margin: 0;
  padding: 0;
  background: transparent;

  @include clickable($cursor: $cursor);

  &::before {
    position: absolute;
    inset: 0 -4px;
    content: "";
  }

  &::after {
    width: 4px;
    height: 44px;
    border-radius: 999px;
    background: var(--text-tertiary);
    content: "";
    opacity: 0;
    transition:
      opacity $motion-duration-standard $motion-ease-standard,
      height $motion-duration-emphasized $motion-ease-out,
      background-color $motion-duration-fast $motion-ease-standard;
  }

  @include hover-or-touch {
    &::after {
      height: 64px;
      opacity: 0.45;
    }
  }

  &:active::after {
    background: var(--accent);
    opacity: 0.9;
  }

  &:focus-visible {
    outline: 0;

    &::after {
      height: 64px;
      background: var(--accent);
      opacity: 0.9;
    }
  }

  .line,
  .icon {
    display: none;
  }
}
</style>
