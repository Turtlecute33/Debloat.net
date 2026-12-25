<template>
  <!-- Mounted at all times, because screen readers only announce changes to existing elements. -->
  <span class="visually-hidden" role="status">{{ isCopied ? 'Copied' : '' }}</span>
</template>

<script lang="ts">
import { defineComponent } from 'vue';

export default defineComponent({
  props: {
    isCopied: {
      type: Boolean,
      required: true,
    },
  },
});
</script>

<style scoped lang="scss">
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  border: 0;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
