<template>
  <li class="item">
    <!-- The label has to contain the checkbox: a press lands beside the input while it shrinks. -->
    <component :is="labelFor ? 'label' : 'div'" class="item__content" :for="labelFor">
      <slot name="control" />
      <!--
        Plain text on purpose. A name can come from the opened file, so it must never be rendered
        as HTML or markdown.
      -->
      <span class="item__text">
        <span class="item__name">{{ name }}</span>
        <span v-if="note" class="item__note">{{ note }}</span>
      </span>
    </component>
  </li>
</template>

<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
  props: {
    name: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      default: undefined,
    },
    /** Identifier of the input in the `control` slot that this text describes. */
    labelFor: {
      type: String,
      default: undefined,
    },
  },
});
</script>

<style scoped lang="scss">
@use "@/presentation/assets/styles/main" as *;

.item {
  position: relative;
  margin: 0;

  & + &::before {
    position: absolute;
    top: 0;
    right: 0;
    left: 14px;
    height: 1px;
    background: var(--hairline);
    content: '';
  }

  &__content {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 14px;
  }

  label#{&}__content {
    @include clickable;
  }

  &__text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }

  &__name {
    font-size: $font-size-absolute-small;
  }

  &__note {
    color: var(--text-secondary);
    font-size: $font-size-absolute-x-small;
  }
}
</style>
