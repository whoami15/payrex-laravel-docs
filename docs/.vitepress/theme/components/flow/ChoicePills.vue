<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";

const props = defineProps<{
  options: string[];
  selected: string;
  label: string;
  plain?: boolean;
}>();

defineEmits<{ choose: [index: number] }>();

const buttons = ref<HTMLButtonElement[]>([]);
const track = ref<HTMLElement>();
const activeLayer = ref<HTMLElement>();
const ready = ref(false);

let resizeObserver: ResizeObserver | undefined;

/** Show the copy of the labels only where the selected button is. */
function updateClip(jump = false) {
  const button = buttons.value[props.options.indexOf(props.selected)];

  if (!track.value || !activeLayer.value || !button) {
    return;
  }

  const left = button.offsetLeft;
  const right = Math.max(
    0,
    track.value.offsetWidth - left - button.offsetWidth,
  );

  activeLayer.value.style.transitionDuration = jump ? "0ms" : "";
  activeLayer.value.style.clipPath = `inset(0 ${right}px 0 ${left}px round 999px)`;
}

watch(
  [() => props.options, () => props.selected],
  ([options], [previous]) => {
    updateClip(options !== previous);
    buttons.value[props.options.indexOf(props.selected)]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  },
  { flush: "post" },
);

onMounted(async () => {
  await nextTick();
  updateClip(true);
  ready.value = true;

  if (track.value) {
    resizeObserver = new ResizeObserver(() => updateClip(true));
    resizeObserver.observe(track.value);
  }
});

onUnmounted(() => resizeObserver?.disconnect());
</script>

<template>
  <div class="pills" :class="{ plain }">
    <div ref="track" class="track" role="group" :aria-label="label">
      <button
        v-for="(option, index) in options"
        :key="option"
        :ref="(el) => (buttons[index] = el as HTMLButtonElement)"
        type="button"
        :class="{ fallback: !ready && option === selected }"
        :aria-pressed="option === selected"
        @click="$emit('choose', index)"
      >
        {{ option }}
      </button>

      <!-- Clipped copy of the labels: slides the highlight and text color in sync -->
      <div class="active-wrap" :class="{ ready }" aria-hidden="true">
        <div ref="activeLayer" class="active-layer">
          <span v-for="option in options" :key="option" class="label-copy">
            {{ option }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pills {
  --pill-bg: var(--vp-c-bg);

  width: fit-content;
  max-width: 100%;
  padding: 4px;
  overflow-x: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg-soft);
  scroll-behavior: smooth;
  scrollbar-width: none;
}

.pills.plain {
  --pill-bg: var(--vp-c-default-soft);

  border-color: transparent;
  background: none;
}

.track {
  position: relative;
  display: inline-flex;
  gap: 2px;
  vertical-align: top;
}

.track button,
.label-copy {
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

.track button {
  position: relative;
  background: none;
  color: var(--vp-c-text-2);
  transition:
    color 150ms ease,
    transform 160ms var(--ease-out);
}

.track button[aria-pressed="false"]:active {
  transform: scale(0.97);
}

.track button.fallback {
  background: var(--pill-bg);
  color: var(--vp-c-text-1);
}

.track button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 1px;
}

.active-wrap {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.08));
}

.plain .active-wrap {
  filter: none;
}

.active-wrap.ready {
  opacity: 1;
}

.active-layer {
  display: flex;
  gap: 2px;
  border-radius: 999px;
  background: var(--pill-bg);
  transition: clip-path 200ms var(--ease-out);
}

.label-copy {
  color: var(--vp-c-text-1);
}

/* The copy lies on top of a see-through highlight, so hide the text below it */
.plain .track button[aria-pressed="true"]:not(.fallback) {
  color: transparent;
}

@media (hover: hover) and (pointer: fine) {
  .track button[aria-pressed="false"]:hover {
    color: var(--vp-c-text-1);
  }
}

@container flow (max-width: 839px) {
  .track button,
  .label-copy {
    padding: 8px 12px;
    font-size: 13px;
  }

  /* With the padding of the track, 44px to tap */
  .track button::after {
    content: "";
    position: absolute;
    inset: -4px 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .track button[aria-pressed="false"]:active {
    transform: none;
  }
}
</style>
