<script setup lang="ts">
import { useData } from "vitepress";
import DefaultTheme from "vitepress/theme";
import { nextTick, provide } from "vue";

const { isDark } = useData();

// Crossfade the whole page between themes instead of cutting from white to
// near-black in one frame. Browsers without View Transitions or users who
// prefer reduced motion switch at once.
provide("toggle-appearance", () => {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  if (!document.startViewTransition || prefersReducedMotion) {
    isDark.value = !isDark.value;

    return;
  }

  document.startViewTransition(async () => {
    // Pause CSS color transitions (like VitePress's 0.5s code-block fade)
    // while flipping .dark so the new snapshot captures final theme colors.
    document.documentElement.classList.add("theme-transitioning");
    isDark.value = !isDark.value;
    await nextTick();
    getComputedStyle(document.documentElement).color;
    document.documentElement.classList.remove("theme-transitioning");
  });
});
</script>

<template>
  <DefaultTheme.Layout />
</template>
