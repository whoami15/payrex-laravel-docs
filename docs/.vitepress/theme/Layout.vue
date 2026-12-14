<script setup lang="ts">
import { useData, useRoute, withBase } from "vitepress";
import DefaultTheme from "vitepress/theme";
import { nextTick, onMounted, provide, watch } from "vue";
import CopyPage from "./components/CopyPage.vue";

const { frontmatter, isDark } = useData();
const route = useRoute();

// A page that was split lists the headings that moved, so that an old link to
// one of them opens the page it is on now. The server never sees the #anchor.
function followMovedAnchor() {
  const moved: Record<string, string[]> = frontmatter.value.movedAnchors ?? {};
  const anchor = window.location.hash.slice(1);
  const page = Object.keys(moved).find((path) => moved[path].includes(anchor));

  if (page) {
    window.location.replace(withBase(`${page}#${anchor}`));
  }
}

onMounted(followMovedAnchor);
watch(() => route.path, followMovedAnchor, { flush: "post" });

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
  <DefaultTheme.Layout>
    <template #doc-before>
      <CopyPage />
    </template>
  </DefaultTheme.Layout>
</template>
