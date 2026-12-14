<script setup lang="ts">
import { useData, useRoute } from "vitepress";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { toPlainMarkdown } from "../plainMarkdown";
import { stepHeadings } from "./flow/scenarios";

const docs = "../../../";

const sources = import.meta.glob<string>("../../../{guide,api,parts}/**/*.md", {
  query: "?raw",
  import: "default",
});

const { page, site } = useData();
const route = useRoute();
const state = ref<"idle" | "copied" | "failed">("idle");

/** The button is on the page before its scripts run, when a click does nothing. */
const ready = ref(false);

let reset: ReturnType<typeof setTimeout> | undefined;

const load = computed(() => sources[docs + page.value.filePath]);

const label = computed(
  () =>
    ({
      idle: "Copy as Markdown",
      copied: "Copied",
      failed: "Couldn't copy",
    })[state.value],
);

async function markdown() {
  const source = await load.value();
  const parts = [...source.matchAll(/<!--@include: \.\.\/(\S+?)-->/g)];
  let text = source;

  for (const [comment, file] of parts) {
    const content = await sources[docs + file]();
    text = text.replace(comment, () => content);
  }

  text = text.replace(
    /^<template #([\w-]+)>$/gm,
    (tag, slot: string) => stepHeadings[slot] ?? tag,
  );

  return toPlainMarkdown(text, `https://payrexlaravel.com${site.value.base}`);
}

async function copy() {
  try {
    // Safari only allows this while it handles the click, so hand it the
    // promise instead of waiting for the text first.
    const text = markdown().then(
      (content) => new Blob([content], { type: "text/plain" }),
    );

    await navigator.clipboard.write([
      new ClipboardItem({ "text/plain": text }),
    ]);
    state.value = "copied";
  } catch {
    state.value = "failed";
  }

  clearTimeout(reset);
  reset = setTimeout(() => (state.value = "idle"), 2000);
}

watch(
  () => route.path,
  () => (state.value = "idle"),
);

onMounted(() => (ready.value = true));

onUnmounted(() => clearTimeout(reset));
</script>

<template>
  <button
    v-if="load"
    type="button"
    class="copy-page"
    :class="{ ready }"
    @click="copy"
  >
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        v-if="state === 'copied'"
        d="M3 8.5l3.2 3L13 4.5"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <template v-else>
        <rect
          x="5.25"
          y="5.25"
          width="8.5"
          height="8.5"
          rx="1.5"
          stroke="currentColor"
          stroke-width="1.25"
        />
        <path
          d="M10.75 5.25V3.75a1.5 1.5 0 0 0-1.5-1.5h-5.5a1.5 1.5 0 0 0-1.5 1.5v5.5a1.5 1.5 0 0 0 1.5 1.5h1.5"
          stroke="currentColor"
          stroke-width="1.25"
        />
      </template>
    </svg>
    <span aria-live="polite">{{ label }}</span>
  </button>
</template>

<style scoped>
.copy-page {
  /* Above the page title: its box covers the button and would take the click */
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 32px;
  margin-bottom: 16px;
  padding: 0 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-2);
  visibility: hidden;
  opacity: 0;
  transition:
    opacity 150ms ease,
    border-color 150ms ease,
    color 150ms ease;
}

.copy-page.ready {
  visibility: visible;
  opacity: 1;
}

.copy-page svg {
  flex: none;
  width: 14px;
  height: 14px;
}

.copy-page:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .copy-page:hover {
    border-color: var(--vp-c-text-3);
    color: var(--vp-c-text-1);
  }
}

/* On the line of the page title, which wraps around the button */
@media (min-width: 640px) {
  .copy-page {
    float: right;
    margin: 4px 0 8px 24px;
  }
}
</style>
