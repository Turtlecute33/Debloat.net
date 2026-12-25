<template>
  <section class="group">
    <h3 class="group__heading">
      <button
        type="button"
        class="group__toggle"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? contentId : undefined"
        @click="isOpen = !isOpen"
      >
        <span class="group__marker" :class="{ 'is-open': isOpen }" aria-hidden="true" />
        {{ title }}
        <span class="group__count">{{ count }}</span>
      </button>
    </h3>
    <div v-if="isOpen" :id="contentId">
      <p v-if="description" class="group__description">
        {{ description }}
      </p>
      <ul class="group__items">
        <slot />
      </ul>
    </div>
  </section>
</template>

<script lang="ts">
import { defineComponent, ref, useId } from 'vue';

export default defineComponent({
  props: {
    title: {
      type: String,
      required: true,
    },
    count: {
      type: Number,
      required: true,
    },
    description: {
      type: String,
      default: undefined,
    },
    /** For long lists that need no decision, so they do not push the buttons out of view. */
    startsClosed: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    return {
      contentId: useId(),
      isOpen: ref(!props.startsClosed),
    };
  },
});
</script>

<style scoped lang="scss">
@use "@/presentation/assets/styles/main" as *;

.group {
  &__heading {
    margin: 0;
    font-size: $font-size-absolute-small;
    line-height: 1.3;
  }

  &__toggle {
    @include reset-button;
    @include clickable;
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 34px;
    border-radius: 8px;
    font-weight: 600;
    text-align: start;

    @include hover-or-touch {
      color: var(--accent-text);
    }
  }

  &__marker {
    flex: 0 0 auto;
    width: 7px;
    height: 7px;
    margin: 0 3px;
    border-right: 1.5px solid currentColor;
    border-bottom: 1.5px solid currentColor;
    transform: rotate(-45deg);

    &.is-open {
      transform: rotate(45deg);
    }
  }

  &__count {
    color: var(--text-tertiary);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }

  &__description {
    margin: 0 0 $spacing-absolute-small;
    color: var(--text-secondary);
    font-size: $font-size-absolute-small;
  }

  &__items {
    @include reset-ul;
    overflow: hidden;
    border-radius: 16px;
    background: var(--fill-grouped);
    box-shadow: inset 0 0 0 1px var(--hairline);
  }
}

@media (pointer: coarse) {
  .group__toggle {
    min-height: 44px;
  }
}
</style>
