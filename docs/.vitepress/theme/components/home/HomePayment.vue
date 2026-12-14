<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";

type Row = {
  title: string;
  detail: string;
  time: string;
  event?: string;
  response?: string;
};

const rows: Row[] = [
  {
    title: "Payment intent created",
    detail: "awaiting_payment_method",
    time: "10:42:01",
  },
  {
    title: "Customer redirected to GCash",
    detail: "awaiting_next_action",
    time: "10:42:03",
  },
  {
    title: "Payment succeeded",
    detail: "succeeded",
    time: "10:42:19",
  },
  {
    title: "Webhook signature verified",
    detail: "POST /payrex/webhook",
    time: "10:42:19",
    response: "200",
  },
  {
    event: "PaymentIntentSucceeded",
    title: "dispatched",
    detail: "App\\Listeners\\MarkOrderPaid",
    time: "10:42:19",
  },
];

// The line from the last PayRex row crosses into the app's rows.
const groups = [
  { name: "payrex", label: "PayRex", rows: [0, 1, 2] },
  { name: "app", label: "Your Laravel app", rows: [3, 4] },
];

const crossing = 2;

const statuses = [
  { text: "Awaiting payment method", tone: "neutral" },
  { text: "Awaiting next action", tone: "warning" },
  { text: "Succeeded", tone: "success" },
];

// How long each step stays current before the next one, in milliseconds.
const steps = [600, 1400, 2200, 900, 800];
const firstHold = 1200;
const hold = 4500;
const fade = 300;

// Rows before this index are done. The server render and reduced motion
// show the finished payment; the loop starts from there.
const progress = ref(rows.length);
const fading = ref(false);
const instant = ref(false);

const statusIndex = computed(() => {
  if (progress.value <= 1) {
    return 0;
  }

  return progress.value === 2 ? 1 : 2;
});

const status = computed(() => statuses[statusIndex.value]);

// The webhook request stays open while its listeners run, then answers 200.
const response = computed(() => {
  if (progress.value >= rows.length) {
    return "ok";
  }

  return progress.value >= 3 ? "pending" : "";
});

function state(index: number) {
  if (index < progress.value) {
    return "done";
  }

  return index === progress.value ? "active" : "upcoming";
}

const root = ref<HTMLElement>();
const pill = ref<HTMLElement>();
let pillAnimation: Animation | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let observer: IntersectionObserver | undefined;
let running = false;
let inView = false;
let first = true;

// The status pill eases between the widths of its labels.
watch(
  statusIndex,
  async () => {
    const el = pill.value;

    if (!el || instant.value) {
      return;
    }

    const from = el.getBoundingClientRect().width;
    pillAnimation?.cancel();
    await nextTick();
    const to = el.getBoundingClientRect().width;

    if (from !== to) {
      pillAnimation = el.animate(
        { width: [`${from}px`, `${to}px`] },
        { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }
  },
  { flush: "pre" },
);

function schedule() {
  clearTimeout(timer);

  if (!running) {
    return;
  }

  if (progress.value < rows.length) {
    timer = setTimeout(() => {
      progress.value++;
      schedule();
    }, steps[progress.value]);

    return;
  }

  timer = setTimeout(restart, first ? firstHold : hold);
  first = false;
}

// Fade the rows out, reset them with transitions off, then fade them back in.
function restart() {
  fading.value = true;

  timer = setTimeout(async () => {
    instant.value = true;
    progress.value = 0;
    await nextTick();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        instant.value = false;
        fading.value = false;
        schedule();
      });
    });
  }, fade);
}

// Only play while the card is on screen and the tab is visible.
function update() {
  const next = inView && !document.hidden;

  if (next === running) {
    return;
  }

  running = next;

  if (!running) {
    clearTimeout(timer);
  } else if (fading.value) {
    restart();
  } else {
    schedule();
  }
}

onMounted(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  observer = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      update();
    },
    { threshold: 0.25 },
  );

  if (root.value) {
    observer.observe(root.value);
  }

  document.addEventListener("visibilitychange", update);
});

onUnmounted(() => {
  clearTimeout(timer);
  observer?.disconnect();
  pillAnimation?.cancel();
  document.removeEventListener("visibilitychange", update);
});
</script>

<template>
  <div
    ref="root"
    class="payment"
    :class="{ fading, instant }"
    role="img"
    aria-label="A ₱999.00 GCash payment intent for Pro Plan. It moves from awaiting payment method to awaiting next action to succeeded. PayRex then posts a webhook to /payrex/webhook: the app verifies its signature, dispatches the PaymentIntentSucceeded event to the MarkOrderPaid listener and answers 200."
  >
    <div class="home-tabbar">
      <span class="home-filetab tab">
        <svg viewBox="0 0 16 16" fill="none">
          <rect
            x="1.75"
            y="3.25"
            width="12.5"
            height="9.5"
            rx="1.75"
            stroke="currentColor"
            stroke-width="1.25"
          />
          <path d="M1.75 6.25h12.5" stroke="currentColor" stroke-width="1.25" />
          <path
            d="M4.25 9.75h2.5"
            stroke="currentColor"
            stroke-width="1.25"
            stroke-linecap="round"
          />
        </svg>
        Payment intent
        <span class="tab-id">pi_7Hc2…xQ9k</span>
      </span>
    </div>

    <div class="summary">
      <div class="amount-row">
        <div class="amount">₱999.00 <span class="currency">PHP</span></div>

        <span ref="pill" class="pill" :class="status.tone">
          <span class="pill-icon">
            <span class="pill-dot" />
            <svg class="pill-check" viewBox="0 0 12 12" fill="none">
              <path
                d="M2.75 6.25 5 8.5l4.25-4.75"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>
          <span class="pill-text">
            <span
              v-for="(item, index) in statuses"
              :key="item.text"
              class="pill-label"
              :class="{ current: index === statusIndex }"
            >
              {{ item.text }}
            </span>
          </span>
        </span>
      </div>

      <div class="meta">
        Pro Plan<span class="sep">·</span>GCash<span class="sep">·</span>Juan
        Dela Cruz
      </div>
    </div>

    <div
      v-for="group in groups"
      :key="group.name"
      class="group"
      :class="group.name"
    >
      <div class="group-label">{{ group.label }}</div>

      <ol class="rows">
        <li
          v-for="index in group.rows"
          :key="index"
          class="row"
          :class="[state(index), { cross: index === crossing }]"
        >
          <span class="dot">
            <svg class="check" viewBox="0 0 14 14" fill="none">
              <path
                d="M4.5 7.25 6.25 9l3.5-3.75"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </span>

          <span class="title">
            <span v-if="rows[index].event" class="event">{{
              rows[index].event
            }}</span>
            {{ rows[index].title }}
          </span>

          <span class="time">{{ rows[index].time }}</span>

          <span class="detail">
            <span class="detail-text">{{ rows[index].detail }}</span>
            <span
              v-if="rows[index].response"
              class="response"
              :class="response"
            >
              <span class="spinner" />
              <span class="code">{{ rows[index].response }}</span>
            </span>
          </span>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.payment {
  /* From the last PayRex row to the first app row's dot */
  --cross: 59px;

  container-type: inline-size;
  font-size: 13px;
  color: var(--vp-c-text-1);
}

.tab-id,
.event,
.time,
.detail,
.code {
  font-family: var(--vp-font-family-mono);
}

/* Tab bar */

.tab {
  min-width: 0;
  white-space: nowrap;
}

.tab-id {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
  font-weight: 400;
  color: var(--vp-c-text-3);
}

/* Amount and status */

.summary {
  padding: 18px 20px;
  border-bottom: 1px solid var(--vp-c-divider);
}

.amount-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.amount {
  font-size: 32px;
  font-weight: 600;
  line-height: 38px;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.currency {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0;
  color: var(--vp-c-text-3);
}

.meta {
  margin-top: 4px;
  line-height: 20px;
  color: var(--vp-c-text-2);
}

.sep {
  margin: 0 7px;
  color: var(--vp-c-text-3);
}

.pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 24px;
  padding: 0 10px 0 8px;
  border-radius: 999px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 500;
  line-height: 16px;
  white-space: nowrap;
  transition:
    color 0.3s ease,
    background-color 0.3s ease,
    opacity 0.3s ease;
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

.pill-icon {
  position: relative;
  flex: none;
  width: 12px;
  height: 12px;
}

.pill-dot,
.pill-check {
  position: absolute;
  transition:
    opacity 0.2s ease,
    transform 0.3s var(--ease-out);
}

.pill-dot {
  inset: 3px;
  border-radius: 50%;
  background: currentColor;
}

.pill-check {
  inset: 0;
  width: 12px;
  height: 12px;
  opacity: 0;
  transform: scale(0.6);
}

.pill.success .pill-dot {
  opacity: 0;
  transform: scale(0.5);
}

.pill.success .pill-check {
  opacity: 1;
  transform: none;
}

.pill-text {
  position: relative;
  display: block;
}

.pill-label {
  display: block;
  transition:
    opacity 0.25s ease,
    filter 0.25s ease;
}

.pill-label:not(.current) {
  position: absolute;
  top: 0;
  left: 0;
  opacity: 0;
  filter: blur(2px);
}

/* Timeline groups: PayRex, then the app across a dashed boundary */

.group {
  padding: 14px 20px 16px;
}

.group.app {
  padding-top: 12px;
  border-top: 1px dashed var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.group-label {
  margin-bottom: 10px;
  padding-left: 26px;
  font-size: 12px;
  font-weight: 500;
  line-height: 20px;
  color: var(--vp-c-text-2);
}

.rows {
  margin: 0;
  padding: 0;
  list-style: none;
  transition: opacity 0.3s ease;
}

.fading .rows,
.fading .pill {
  opacity: 0;
}

.row {
  position: relative;
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr) auto;
  column-gap: 12px;
}

.row:not(:last-child) {
  padding-bottom: 14px;
}

/* The rail from each dot to the next: a grey track and a brand fill */
.row:not(:last-child)::before,
.row:not(:last-child)::after,
.row.cross::before,
.row.cross::after {
  content: "";
  position: absolute;
  top: 20px;
  bottom: 0;
  left: 6.25px;
  width: 1.5px;
  border-radius: 1px;
}

.row.cross::before,
.row.cross::after {
  bottom: calc(-1 * var(--cross));
}

.row::before {
  background: var(--vp-c-divider);
}

.row::after {
  background: var(--vp-c-brand-1);
  transform: scaleY(0);
  transform-origin: top;
  transition: transform 0.4s var(--ease-in-out);
}

.row.cross::after {
  transition-duration: 0.6s;
}

.row.done::after {
  transform: none;
}

/* Dots: hollow when upcoming, a pulsing core when current, a check when done */
.dot {
  grid-column: 1;
  grid-row: 1 / span 2;
  align-self: start;
  position: relative;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  margin-top: 3px;
  border: 1.5px solid var(--vp-c-divider);
  border-radius: 50%;
  background: var(--vp-c-bg);
  color: #fff;
  transition:
    border-color 0.25s ease,
    background-color 0.25s ease;
}

.dot::before,
.dot::after {
  content: "";
  position: absolute;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  opacity: 0;
  pointer-events: none;
}

.dot::before {
  inset: 2.5px;
  transform: scale(0.5);
  transition:
    opacity 0.2s ease,
    transform 0.3s var(--ease-out);
}

.dot::after {
  inset: -1.5px;
}

.row.active .dot {
  border-color: var(--vp-c-brand-1);
  transition-delay: 0.25s;
}

.row.active .dot::before {
  opacity: 1;
  transform: none;
  transition-delay: 0.25s;
}

.row.active .dot::after {
  animation: halo 1.6s var(--ease-out) 0.35s infinite;
}

.row.done .dot {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-1);
}

.check {
  position: absolute;
  inset: -1.5px;
  width: 14px;
  height: 14px;
}

.check path {
  stroke-dasharray: 8;
  stroke-dashoffset: 8;
  transition: stroke-dashoffset 0.3s var(--ease-out) 0.1s;
}

.row.done .check path {
  stroke-dashoffset: 0;
}

@keyframes halo {
  0% {
    opacity: 0.35;
    transform: scale(1);
  }

  100% {
    opacity: 0;
    transform: scale(2.4);
  }
}

/* Row text */

.title,
.detail {
  grid-column: 2;
  min-width: 0;
  transition: opacity 0.3s ease;
}

.title {
  font-weight: 500;
  line-height: 20px;
}

.event {
  font-size: 12px;
}

.detail {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  line-height: 18px;
  color: var(--vp-c-text-2);
}

.detail-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row.upcoming .title,
.row.upcoming .detail {
  opacity: 0.4;
}

.time {
  grid-column: 3;
  grid-row: 1;
  font-size: 12px;
  line-height: 20px;
  color: var(--vp-c-text-3);
  opacity: 0;
  filter: blur(2px);
  transition:
    opacity 0.3s ease,
    filter 0.3s ease;
}

.row.done .time {
  opacity: 1;
  filter: none;
}

/* The webhook's response: a spinner while listeners run, then 200 */
.response {
  flex: none;
  display: inline-grid;
}

.response > * {
  grid-area: 1 / 1;
  align-self: center;
  justify-self: start;
}

.spinner {
  box-sizing: border-box;
  width: 11px;
  height: 11px;
  border: 1.5px solid var(--vp-c-text-3);
  border-right-color: transparent;
  border-radius: 50%;
  opacity: 0;
  transition: opacity 0.2s ease;
}

/* It appears once the rail reaches the webhook's dot */
.response.pending .spinner {
  opacity: 1;
  transition-delay: 0.45s;
  animation: spin 0.7s linear infinite;
}

.code {
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
  color: var(--vp-c-success-1);
  background: var(--vp-c-success-soft);
  opacity: 0;
  filter: blur(2px);
  transform: scale(0.9);
  transition:
    opacity 0.25s ease,
    filter 0.25s ease,
    transform 0.3s var(--ease-out);
}

.response.ok .code {
  opacity: 1;
  filter: none;
  transform: none;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/*
 * The amount and the widest status ("Awaiting payment method") need about
 * 392px side by side. Narrower cards put the status under the amount, for
 * every status, so the layout does not change during the loop.
 */
@container (max-width: 400px) {
  .amount-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
}

/* On narrow cards the class names need the room more than the times do */
@container (max-width: 380px) {
  .row {
    grid-template-columns: 14px minmax(0, 1fr);
  }

  .time {
    display: none;
  }
}

/* Resetting the loop: no transitions while the rows are hidden */
.payment.instant *,
.payment.instant *::before,
.payment.instant *::after {
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .payment *,
  .payment *::before,
  .payment *::after {
    transition: none !important;
    animation: none !important;
  }
}
</style>
