<template>
  <div ref="sliderElement" class="slider">
    <div ref="firstElement" class="first">
      <slot name="first" />
    </div>
    <SliderHandle
      class="handle"
      :pane-name="firstName"
      :pane-width="firstWidth"
      :min-pane-width="firstWidthRange.min"
      :max-pane-width="firstWidthRange.max"
      @resized="onResize($event)"
    />
    <div ref="secondElement" class="second">
      <slot name="second" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, shallowRef } from 'vue';
import { useAnimationFrameLimiter } from '@/presentation/components/Shared/Hooks/Resize/UseAnimationFrameLimiter';
import { useResizeObserver } from '@/presentation/components/Shared/Hooks/Resize/UseResizeObserver';
import SliderHandle from './SliderHandle.vue';

export default defineComponent({
  components: {
    SliderHandle,
  },
  props: {
    /** Accessible name of the resize handle, which has to match the name of the first pane. */
    firstName: {
      type: String,
      required: true,
    },
    firstMinWidth: {
      type: String,
      required: true,
    },
    firstInitialWidth: {
      type: String,
      required: true,
    },
    secondMinWidth: {
      type: String,
      required: true,
    },
  },
  setup(props) {
    const sliderElement = shallowRef<HTMLElement>();
    const firstElement = shallowRef<HTMLElement>();
    const secondElement = shallowRef<HTMLElement>();
    const firstWidth = ref(0);
    const firstWidthRange = ref({ min: 0, max: 0 });
    const { resetNextFrame } = useAnimationFrameLimiter();
    let pendingDisplacementX = 0;

    function onResize(displacementX: number): void {
      pendingDisplacementX += displacementX;
      resetNextFrame(() => {
        const element = firstElement.value;
        if (!element) {
          throw new Error('The element reference ref is not correctly assigned to a DOM element.');
        }
        const leftWidth = element.offsetWidth + pendingDisplacementX;
        element.style.width = `${leftWidth}px`;
        pendingDisplacementX = 0;
        measureFirstWidth();
      });
    }

    // The limits are relative to the slider, so they change with the window.
    useResizeObserver({
      observedElementRef: sliderElement,
      observeCallback: measureFirstWidth,
      throttleInMs: 200,
    });

    function measureFirstWidth(): void {
      if (!sliderElement.value || !firstElement.value || !secondElement.value) {
        return;
      }
      const sliderWidth = sliderElement.value.offsetWidth;
      const sharedWidth = firstElement.value.offsetWidth + secondElement.value.offsetWidth;
      firstWidth.value = firstElement.value.offsetWidth;
      firstWidthRange.value = {
        min: Math.round(toPixels(props.firstMinWidth, sliderWidth)),
        max: Math.round(sharedWidth - toPixels(props.secondMinWidth, sliderWidth)),
      };
    }

    return {
      sliderElement,
      firstElement,
      secondElement,
      firstWidth,
      firstWidthRange,
      onResize,
    };
  },
});

/** Supports what the panes use as minimum width: a percentage of the slider, or pixels. */
function toPixels(cssWidth: string, sliderWidth: number): number {
  const width = parseFloat(cssWidth);
  return cssWidth.endsWith('%') ? (width / 100) * sliderWidth : width;
}
</script>

<style lang="scss" scoped>
@use "@/presentation/assets/styles/main" as *;

.slider {
  display: flex;
  flex-direction: row;

  .first {
    min-width: v-bind(firstMinWidth);
    width: v-bind(firstInitialWidth);
  }
  .second {
    flex: 1;
    min-width: v-bind(secondMinWidth);
  }
  @media screen and (max-width: $media-vertical-view-breakpoint) {
    flex-direction: column;

    .first {
      width: auto !important;
    }
    .handle {
      display: none;
    }
  }
}
</style>
