<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { withBase } from "vitepress";

interface Tab {
  id: string;
  label: string;
  file: string;
  text: string;
  link: string;
  linkText: string;
}

const props = defineProps<{ tabs: Tab[] }>();

const active = ref(props.tabs[0].id);
const buttons = ref<HTMLButtonElement[]>([]);
const track = ref<HTMLElement>();
const activeLayer = ref<HTMLElement>();
const ready = ref(false);

let skipNextTransition = true;
let resizeObserver: ResizeObserver | undefined;

function updateClip(instant = false) {
  const trackEl = track.value;
  const layerEl = activeLayer.value;
  const index = props.tabs.findIndex((tab) => tab.id === active.value);
  const button = buttons.value[index];

  if (!trackEl || !layerEl || !button) {
    return;
  }

  const left = button.offsetLeft;
  const right = Math.max(0, trackEl.scrollWidth - left - button.offsetWidth);

  layerEl.style.transitionDuration = instant ? "0ms" : "";
  layerEl.style.clipPath = `inset(0 ${right}px 0 ${left}px round 999px)`;
}

function select(id: string) {
  if (active.value === id) {
    return;
  }

  skipNextTransition = false;
  active.value = id;
}

function move(event: KeyboardEvent, index: number) {
  let next: number | undefined;

  if (event.key === "ArrowRight") {
    next = (index + 1) % props.tabs.length;
  } else if (event.key === "ArrowLeft") {
    next = (index - 1 + props.tabs.length) % props.tabs.length;
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = props.tabs.length - 1;
  } else {
    return;
  }

  event.preventDefault();
  skipNextTransition = true;
  active.value = props.tabs[next].id;
  buttons.value[next]?.focus();
}

watch(active, () => {
  updateClip(skipNextTransition);
});

onMounted(async () => {
  await nextTick();
  updateClip(true);
  ready.value = true;

  if (track.value) {
    resizeObserver = new ResizeObserver(() => updateClip(true));
    resizeObserver.observe(track.value);
  }

  document.fonts?.ready.then(() => updateClip(true));
});

onUnmounted(() => {
  resizeObserver?.disconnect();
});
</script>

<template>
  <section class="home-row">
    <div class="home-cell examples">
      <div class="examples-grid">
        <div class="examples-copy">
          <h2 class="home-heading">Code examples</h2>
          <div class="stack">
            <div
              v-for="tab in tabs"
              :key="tab.id"
              :class="{ active: active === tab.id }"
              :aria-hidden="active !== tab.id"
            >
              <p class="home-text">{{ tab.text }}</p>
              <div class="home-actions">
                <a class="home-button" :href="withBase(tab.link)">
                  {{ tab.linkText }}
                </a>
              </div>
            </div>
          </div>
        </div>

        <div class="examples-code">
          <div class="pills">
            <div
              ref="track"
              class="pills-track"
              role="tablist"
              aria-label="Code examples"
            >
              <button
                v-for="(tab, index) in tabs"
                :key="tab.id"
                :ref="(el) => (buttons[index] = el as HTMLButtonElement)"
                type="button"
                role="tab"
                :id="`example-tab-${tab.id}`"
                :aria-selected="active === tab.id"
                :aria-controls="`example-panel-${tab.id}`"
                :tabindex="active === tab.id ? 0 : -1"
                :class="{
                  active: active === tab.id,
                  fallback: !ready && active === tab.id,
                }"
                @click="select(tab.id)"
                @keydown="move($event, index)"
              >
                {{ tab.label }}
              </button>

              <!-- Clipped copy of the tab labels: slides the active pill and text color in sync -->
              <div
                class="pills-active-wrap"
                :class="{ ready }"
                aria-hidden="true"
              >
                <div ref="activeLayer" class="pills-active">
                  <span
                    v-for="tab in tabs"
                    :key="tab.id"
                    class="pill-label-copy"
                  >
                    {{ tab.label }}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div class="home-window bleed code-window">
            <div class="home-window-inner stack">
              <div
                v-for="tab in tabs"
                :key="tab.id"
                :class="{ active: active === tab.id }"
                :id="`example-panel-${tab.id}`"
                role="tabpanel"
                :aria-labelledby="`example-tab-${tab.id}`"
                :aria-hidden="active !== tab.id"
              >
                <div class="home-tabbar">
                  <span class="home-filetab">
                    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M9.5 1.75H4.25a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V5L9.5 1.75Z"
                        stroke="currentColor"
                        stroke-width="1.25"
                        stroke-linejoin="round"
                      />
                      <path
                        d="M9.5 1.75V5h3.25M6.75 8.25 5.5 9.5l1.25 1.25M9.25 8.25l1.25 1.25-1.25 1.25"
                        stroke="currentColor"
                        stroke-width="1.25"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                    {{ tab.file }}
                  </span>
                </div>
                <div class="vp-doc code">
                  <slot :name="tab.id" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.examples-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 32px;
}

.examples-copy {
  max-width: 560px;
}

/*
 * Every tab's description and code sit in the same grid cell, so both take
 * the height of the tallest tab and switching tabs never moves the page.
 */
.stack {
  display: grid;
}

.stack > * {
  grid-area: 1 / 1;
}

.stack > :not(.active) {
  visibility: hidden;
}

.pills {
  width: fit-content;
  max-width: 100%;
  margin-bottom: 20px;
  padding: 4px;
  overflow-x: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
}

.pills-track {
  position: relative;
  display: inline-flex;
  gap: 2px;
}

.pills button,
.pill-label-copy {
  flex: none;
  padding: 6px 14px;
  border: 0;
  border-radius: 999px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
}

.pills button {
  background: none;
  color: var(--vp-c-text-2);
  cursor: pointer;
  transition:
    color 150ms ease,
    transform 160ms var(--ease-out);
}

.pills button:not(.active):active {
  transform: scale(0.97);
}

.pills button.fallback {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg);
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.06),
    0 0 0 1px var(--vp-c-divider);
}

.pills button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 1px;
}

.pills-active-wrap {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.08));
}

.pills-active-wrap.ready {
  opacity: 1;
}

.pills-active {
  display: flex;
  gap: 2px;
  border-radius: 999px;
  background: var(--vp-c-bg);
  transition: clip-path 200ms var(--ease-out);
}

.pill-label-copy {
  color: var(--vp-c-text-1);
}

@media (hover: hover) and (pointer: fine) {
  .pills button:hover {
    color: var(--vp-c-text-1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pills button:not(.active):active {
    transform: none;
  }

  .pills-active {
    transition: none;
  }
}

/* The window runs into the cell's right and bottom edges */
.code-window {
  margin: 0 -24px -32px 0;
}

.code-window .home-window-inner {
  min-height: 380px;
}

.code {
  --vp-code-block-bg: var(--vp-c-bg);
}

.code :deep(div[class*="language-"]) {
  margin: 0;
  border-radius: 0;
}

.code :deep(span.lang) {
  display: none;
}

@media (min-width: 640px) {
  .code-window {
    margin: 0 -48px -48px 0;
  }
}

@media (min-width: 1200px) {
  .examples-grid {
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 48px;
  }
}
</style>
