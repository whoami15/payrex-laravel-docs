<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from "vue";
import { statusLabel } from "./scenarios";

const props = defineProps<{
  /** Every status this pill can show, so it can fade between their labels. */
  statuses: string[];
  current: string;
  /** Change without moving, for steps taken with the keyboard. */
  instant: boolean;
}>();

const tones: Record<string, string> = {
  processing: "warning",
  awaiting_capture: "warning",
  authorized: "warning",
  refunding: "warning",
  succeeded: "success",
  paid: "success",
};

const tone = computed(() => tones[props.current] ?? "neutral");
const pill = ref<HTMLElement>();
let animation: Animation | undefined;

// The pill eases between the widths of its labels.
watch(
  () => props.current,
  async () => {
    const el = pill.value;

    if (!el) {
      return;
    }

    const from = el.getBoundingClientRect().width;
    animation?.cancel();

    if (
      props.instant ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    await nextTick();
    const to = el.getBoundingClientRect().width;

    if (from !== to) {
      const easing =
        getComputedStyle(el).getPropertyValue("--ease-out").trim() ||
        "cubic-bezier(0.23, 1, 0.32, 1)";

      animation = el.animate(
        { width: [`${from}px`, `${to}px`] },
        { duration: 200, easing },
      );
    }
  },
  { flush: "pre" },
);

onUnmounted(() => animation?.cancel());
</script>

<template>
  <span ref="pill" class="pill" :class="tone">
    <span class="icon">
      <span class="dot" />
      <svg class="check" viewBox="0 0 12 12" fill="none">
        <path
          d="M2.75 6.25 5 8.5l4.25-4.75"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </span>
    <span class="text">
      <span
        v-for="status in statuses"
        :key="status"
        class="label"
        :class="{ current: status === current }"
        >{{ statusLabel(status) }}</span
      >
    </span>
  </span>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 24px;
  padding: 0 10px 0 8px;
  overflow: hidden;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
  transition:
    color 200ms var(--ease-out),
    background-color 200ms var(--ease-out);
}

.pill.neutral {
  color: var(--vp-c-text-2);
  background: var(--vp-c-default-soft);
}

.pill.warning {
  color: var(--vp-c-warning-1);
  background: var(--vp-c-warning-soft);
}

.pill.success {
  color: var(--vp-c-success-1);
  background: var(--vp-c-success-soft);
}

.icon {
  position: relative;
  flex: none;
  width: 12px;
  height: 12px;
}

.dot,
.check {
  position: absolute;
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}

.dot {
  inset: 3px;
  border-radius: 50%;
  background: currentColor;
}

.check {
  inset: 0;
  width: 12px;
  height: 12px;
  opacity: 0;
  transform: scale(0.85);
}

.pill.success .dot {
  opacity: 0;
  transform: scale(0.85);
}

.pill.success .check {
  opacity: 1;
  transform: none;
}

.text {
  position: relative;
  display: block;
}

.label {
  display: block;
  transition:
    opacity 200ms var(--ease-out),
    filter 200ms var(--ease-out);
}

.label:not(.current) {
  position: absolute;
  top: 0;
  left: 0;
  opacity: 0;
  filter: blur(2px);
}

/* VitePress stops every transition here. Bring back the fades, which don't move. */
@media (prefers-reduced-motion: reduce) {
  .pill {
    transition:
      color 200ms var(--ease-out),
      background-color 200ms var(--ease-out) !important;
  }

  .dot,
  .check,
  .label {
    transform: none !important;
    transition: opacity 200ms var(--ease-out) !important;
  }
}
</style>
