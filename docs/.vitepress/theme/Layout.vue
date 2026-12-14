<script setup lang="ts">
import { useData } from "vitepress";
import DefaultTheme from "vitepress/theme";
import { nextTick, provide } from "vue";

const { isDark } = useData();

// Crossfade the whole page between themes instead of cutting from white to
// near-black in one frame. Browsers without View Transitions switch at once.
provide("toggle-appearance", () => {
  if (!document.startViewTransition) {
    isDark.value = !isDark.value;

    return;
  }

  document.startViewTransition(async () => {
    isDark.value = !isDark.value;
    await nextTick();
  });
});
</script>

<template>
  <DefaultTheme.Layout />
</template>
