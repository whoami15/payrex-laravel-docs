<script setup lang="ts">
/*
 * Code lines for the homepage illustrations. Each token is a kind and its
 * text; the kind picks a colour from home.css. Two kinds are editor UI:
 * "hint" is an inferred type shown inline, "caret" the text cursor.
 * Rendering from data keeps the indentation, which the template compiler
 * would collapse.
 */
defineProps<{ lines: [kind: string, text: string][][] }>();
</script>

<template>
  <div class="home-code">
    <div v-for="(line, index) in lines" :key="index" class="home-code-line">
      <span
        v-for="([kind, text], position) in line"
        :key="position"
        :class="kind ? `tk-${kind}` : undefined"
        >{{ text }}</span
      >
    </div>
    <slot />
  </div>
</template>

<style scoped>
.tk-hint {
  display: inline-block;
  margin: 0 2px 0 6px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11.5px;
  line-height: 18px;
  vertical-align: 1px;
  color: var(--vp-c-text-2);
  background: var(--vp-c-default-soft);
}

.tk-caret {
  display: inline-block;
  width: 1.5px;
  height: 16px;
  vertical-align: -3px;
  background: var(--vp-c-text-1);
  animation: blink 1.06s step-end infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tk-caret {
    animation: none;
  }
}
</style>
