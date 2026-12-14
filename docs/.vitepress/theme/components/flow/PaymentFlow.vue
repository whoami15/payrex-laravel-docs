<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import ChoicePills from "./ChoicePills.vue";
import StatusPill from "./StatusPill.vue";
import {
  paymentTypes,
  statusLabel,
  type PaymentType,
  type Scenario,
} from "./scenarios";

const type = shallowRef<PaymentType>(paymentTypes[0]);
const scenario = shallowRef<Scenario>(paymentTypes[0].scenarios[0]);
const index = ref(0);

/** The last move was to an earlier step, so the timeline doesn't wait for its line. */
const back = ref(false);

/** The reader uses the keyboard, where a step changes without moving. */
const instant = ref(false);

const timeline = ref<HTMLElement>();
const detail = ref<HTMLElement>();
const frame = ref<HTMLElement>();

const scenarios = paymentTypes.flatMap(({ name, scenarios }) =>
  scenarios.map((item) => ({ ...item, name: `${name}: ${item.outcome}` })),
);
const allSteps = scenarios.flatMap(({ steps }) => steps);
const paymentStatuses = [...new Set(allSteps.map(({ payment }) => payment))];
const orderStatuses = [...new Set(allSteps.map(({ order }) => order))];

const typeNames = paymentTypes.map(({ name }) => name);
const outcomes = computed(() =>
  type.value.scenarios.map(({ outcome }) => outcome),
);

const steps = computed(() => scenario.value.steps);
const step = computed(() => steps.value[index.value]);
const isLast = computed(() => index.value === steps.value.length - 1);

const announcement = computed(
  () =>
    `Step ${index.value + 1} of ${steps.value.length}. ` +
    `${step.value.actor}: ${step.value.title}. ` +
    `Payment: ${statusLabel(step.value.payment)}. ` +
    `Order: ${statusLabel(step.value.order)}.`,
);

function chooseType(next: PaymentType) {
  type.value = next;
  chooseScenario(next.scenarios[0]);
}

function chooseScenario(next: Scenario) {
  scenario.value = next;
  index.value = 0;
}

function go(position: number) {
  if (position < 0 || position >= steps.value.length) {
    return;
  }

  back.value = position < index.value;
  index.value = position;
  showStart();
}

/** Without the timeline the buttons are pinned, so a reader may be far below the start. */
function showStart() {
  if (!detail.value || !frame.value || timeline.value?.offsetParent) {
    return;
  }

  const navigation = parseFloat(getComputedStyle(detail.value).scrollMarginTop);

  if (frame.value.getBoundingClientRect().top < navigation) {
    detail.value.scrollIntoView({ behavior: "instant" });
  }
}

/** An event name such as payment_intent.succeeded may wrap after . and _ */
const parts = (title: string) => title.split(/(?<=[._])/);

function dotState(position: number) {
  if (position < index.value) {
    return "done";
  }

  if (position > index.value) {
    return "upcoming";
  }

  return isLast.value ? "done last" : "active";
}

/** Earlier steps wait on the left and later ones on the right. */
function contentState(id: string, position: number) {
  if (id !== scenario.value.id) {
    return "";
  }

  if (position === index.value) {
    return "current";
  }

  return position < index.value ? "before" : "after";
}
</script>

<template>
  <div
    class="flow"
    :class="{ instant }"
    @pointerdown.capture="instant = false"
    @keydown.capture="instant = true"
  >
    <div class="choices">
      <ChoicePills
        :options="typeNames"
        :selected="type.name"
        label="How the customer pays"
        @choose="chooseType(paymentTypes[$event])"
      />
      <ChoicePills
        :options="outcomes"
        :selected="scenario.outcome"
        label="Outcome"
        plain
        @choose="chooseScenario(type.scenarios[$event])"
      />
    </div>

    <div class="body">
      <ol ref="timeline" class="steps" :class="{ back }">
        <li
          v-for="(item, position) in steps"
          :key="`${scenario.id}-${position}`"
          :class="dotState(position)"
        >
          <button
            type="button"
            :aria-current="position === index ? 'step' : undefined"
            @click="go(position)"
          >
            <span class="dot" aria-hidden="true">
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
            <span class="label">
              <span class="actor">{{ item.actor }}</span>
              <span class="title"
                ><template v-for="(part, key) in parts(item.title)" :key="key"
                  >{{ part }}<wbr /></template
              ></span>
            </span>
          </button>
        </li>
      </ol>

      <div ref="detail" class="detail">
        <dl class="statuses">
          <div>
            <dt>Payment</dt>
            <dd>
              <span class="visually-hidden">{{
                statusLabel(step.payment)
              }}</span>
              <StatusPill
                :statuses="paymentStatuses"
                :current="step.payment"
                :instant="instant"
                aria-hidden="true"
              />
            </dd>
          </div>
          <div>
            <dt>Order</dt>
            <dd>
              <span class="visually-hidden">{{ statusLabel(step.order) }}</span>
              <StatusPill
                :statuses="orderStatuses"
                :current="step.order"
                :instant="instant"
                aria-hidden="true"
              />
            </dd>
          </div>
        </dl>

        <p class="visually-hidden" role="status">{{ announcement }}</p>

        <!--
          Every step lies in the same grid cells, so the panel is as tall as
          the longest one and nothing below the code moves between steps.
        -->
        <div class="stack">
          <div ref="frame" class="frame" />

          <template v-for="item in scenarios" :key="item.id">
            <section
              v-for="(entry, position) in item.steps"
              :key="position"
              class="content vp-doc"
              :class="contentState(item.id, position)"
              :aria-label="`${entry.actor}: ${entry.title}`"
            >
              <p class="step-name">
                <!-- Shown when JavaScript is off, where every step is on the page -->
                <span class="step-scenario" hidden
                  >{{ item.name }}, step {{ position + 1 }}<br
                /></span>
                <span class="actor">{{ entry.actor }}</span>
                <strong
                  ><template
                    v-for="(part, key) in parts(entry.title)"
                    :key="key"
                    >{{ part }}<wbr /></template
                ></strong>
              </p>
              <slot :name="`${item.id}-${position + 1}`" />
            </section>
          </template>
        </div>

        <div class="moves">
          <button
            type="button"
            :aria-disabled="index === 0"
            @click="go(index - 1)"
          >
            Back
          </button>
          <span class="count">Step {{ index + 1 }} of {{ steps.length }}</span>
          <button
            type="button"
            class="next"
            :aria-disabled="isLast"
            @click="go(index + 1)"
          >
            Next step
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.flow {
  /* clip instead of hidden, so the buttons can stick to the screen */
  overflow: hidden;
  overflow: clip;
  container: flow / inline-size;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
}

.flow :deep(button) {
  touch-action: manipulation;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.choices {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  padding: 12px 16px 8px;
  border-bottom: 1px solid var(--vp-c-divider);
}

/* ── Steps: the timeline of the home page's payment card ── */

.steps {
  display: none;
  margin: 0;
  padding: 12px 0;
  list-style: none;
}

.steps li {
  position: relative;
  margin: 0;
}

/* The line to the next dot: a grey track and a brand fill */
.steps li:not(:last-child)::before,
.steps li:not(:last-child)::after {
  content: "";
  position: absolute;
  top: 32px;
  bottom: -12px;
  left: 26.25px;
  width: 1.5px;
  border-radius: 1px;
}

.steps li::before {
  background: var(--vp-c-divider);
}

.steps li::after {
  background: var(--vp-c-brand-1);
  transform: scaleY(0);
  transform-origin: top;
  transition: transform 150ms var(--ease-out);
}

.steps li.done::after {
  transform: none;
  transition: transform 250ms var(--ease-in-out);
}

.steps button {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  column-gap: 12px;
  width: 100%;
  padding: 12px 12px 12px 20px;
  text-align: left;
}

/* Hollow when upcoming, a core when current, a check when done */
.dot {
  position: relative;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  margin-top: 3px;
  border: 1.5px solid var(--vp-c-text-3);
  border-radius: 50%;
  background: var(--vp-c-bg);
  color: #fff;
  transition:
    border-color 120ms ease,
    background-color 120ms ease;
}

.dot::before {
  content: "";
  position: absolute;
  inset: 2.5px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  opacity: 0;
  transform: scale(0.85);
  transition:
    opacity 120ms var(--ease-out),
    transform 120ms var(--ease-out);
}

.active .dot,
.done .dot {
  border-color: var(--vp-c-brand-1);
}

.active .dot::before {
  opacity: 1;
  transform: none;
}

.done .dot {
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
}

.done .check path {
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 200ms var(--ease-out) 100ms;
}

/* Going forward, a dot changes when the line reaches it */
.steps:not(.back) .active .dot,
.steps:not(.back) .active .dot::before,
.steps:not(.back) .last .dot {
  transition-delay: 180ms;
}

.steps:not(.back) .last .check path {
  transition-delay: 240ms;
}

.label {
  display: grid;
  transform-origin: left;
  transition: transform 160ms var(--ease-out);
}

.steps button:active .label {
  transform: scale(0.97);
}

.actor {
  font-size: 12px;
  line-height: 20px;
  color: var(--vp-c-text-2);
}

.title {
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  overflow-wrap: anywhere;
  color: var(--vp-c-text-2);
  transition: color 150ms ease;
}

.steps [aria-current] .title {
  color: var(--vp-c-text-1);
}

/* ── Status of the payment and the order ── */

.detail {
  position: relative;
  min-width: 0;
  scroll-margin-top: 48px;
}

.statuses {
  display: grid;
  grid-template-columns: 196px minmax(0, 1fr);
  margin: 0;
  padding: 12px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  contain: layout style;
}

.statuses dt {
  font-size: 13px;
  font-weight: 400;
  line-height: 24px;
  color: var(--vp-c-text-2);
}

.statuses dd {
  height: 24px;
  margin: 0;
  line-height: 0;
}

/* ── The current step ── */

.stack,
.content {
  display: grid;
  grid-template-rows: auto auto 1fr auto;
  grid-template-columns: minmax(0, 1fr);
}

.content {
  grid-area: 1 / 1 / 5 / 2;
  grid-template-rows: subgrid;
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 100ms var(--ease-out),
    transform 200ms var(--ease-out),
    visibility 0s 100ms;
}

.content.before {
  transform: translateX(-8px);
}

.content.after {
  transform: translateX(8px);
}

.content.current {
  opacity: 1;
  visibility: visible;
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}

/* The window around the code. It stays still while the steps move over it. */
@supports (grid-template-rows: subgrid) {
  .frame {
    grid-area: 3 / 1;
    border-block: 1px solid var(--vp-c-divider);
  }

  .frame::before {
    content: "";
    display: block;
    height: 40px;
    border-bottom: 1px solid var(--vp-c-divider);
    background: var(--vp-c-bg-soft);
  }
}

.step-name {
  grid-row: 1;
  margin: 0;
  padding: 14px 16px 0;
  font-size: 15px;
  line-height: 24px;
}

.step-name .actor {
  display: block;
}

.step-name strong {
  overflow-wrap: anywhere;
}

.content > :deep(p:not(.step-name)) {
  grid-row: 2;
  margin: 0;
  padding: 4px 16px 14px;
  font-size: 15px;
  line-height: 24px;
  text-wrap: pretty;
}

.content > :deep(.vp-code-group + p) {
  grid-row: 4;
  padding-block: 14px;
}

.content > :deep(.vp-code-group) {
  grid-row: 3;
  min-width: 0;
  margin: 0;
  padding-block: 1px;
}

.content :deep(.tabs) {
  height: 40px;
  margin: 0;
  padding: 0;
  border-radius: 0;
  background: none;
  box-shadow: none;
  scrollbar-width: none;
}

.content :deep(.tabs label) {
  height: 40px;
  padding: 0 16px;
  border: 0;
  border-right: 1px solid var(--vp-c-divider);
  font-size: 13px;
  line-height: 40px;
  color: var(--vp-c-text-2);
  transition: color 150ms ease;
}

.content :deep(.tabs label::after) {
  display: none;
}

.content :deep(.tabs input:checked + label) {
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}

.content :deep(.tabs input:focus-visible + label) {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: -2px;
}

/* The active tab runs into the code: it covers the line below the tabs */
.content :deep(.tabs),
.content :deep(.tabs input:checked + label) {
  height: 41px;
}

.content :deep(.blocks) {
  margin-top: -1px;
  padding-top: 1px;
}

.content :deep(div[class*="language-"]) {
  --vp-code-line-height: 20px;
  --vp-code-font-size: 13px;

  margin: 0;
  border-radius: 0 !important;
  background: none;
}

.content :deep(div[class*="language-"] pre) {
  padding: 16px 0;
}

.content :deep(div[class*="language-"] code) {
  padding: 0 16px;
}

.content :deep(span.lang) {
  display: none;
}

/* ── Back and Next: pinned to the screen when there is no timeline ── */

.moves {
  position: sticky;
  z-index: 1;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-top: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
}

.count {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-2);
}

.moves button {
  height: 44px;
  padding: 0 18px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  color: var(--vp-c-text-1);
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    color 150ms ease,
    transform 160ms var(--ease-out);
}

.moves .next {
  border-color: var(--vp-c-brand-3);
  background: var(--vp-c-brand-3);
  color: #fff;
}

.moves button:not([aria-disabled="true"]):active {
  transform: scale(0.97);
}

.moves button[aria-disabled="true"] {
  border-color: var(--vp-c-divider);
  background: none;
  color: var(--vp-c-text-3);
  cursor: default;
}

.steps button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: -2px;
}

.moves button:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

@media (hover: hover) and (pointer: fine) {
  .steps button:hover .title {
    color: var(--vp-c-text-1);
  }

  .moves button:not([aria-disabled="true"]):hover {
    border-color: var(--vp-c-text-3);
  }

  .moves .next:not([aria-disabled="true"]):hover {
    border-color: var(--vp-c-brand-2);
    background: var(--vp-c-brand-2);
  }
}

/* Wide enough for the timeline, which depends on the sidebar of the page too */
@container flow (min-width: 840px) {
  .body {
    display: grid;
    grid-template-columns: 296px minmax(0, 1fr);
  }

  .steps {
    display: block;
  }

  .detail {
    border-left: 1px solid var(--vp-c-divider);
  }

  .statuses {
    grid-template-columns: 276px minmax(0, 1fr);
    padding: 12px 20px;
  }

  .statuses > div {
    display: flex;
    gap: 10px;
  }

  /* The timeline names the step */
  .step-name {
    display: none;
    padding-inline: 20px;
  }

  .content > :deep(p:not(.step-name)) {
    padding: 14px 20px;
  }

  .content :deep(div[class*="language-"] code) {
    padding: 0 20px;
  }

  .content :deep(.tabs label) {
    padding: 0 20px;
  }

  /* The buttons share a row with the note below the code */
  .content > :deep(.vp-code-group + p) {
    margin-right: 212px;
    padding-right: 0;
  }

  .moves {
    position: absolute;
    right: 20px;
    bottom: 21px;
    gap: 8px;
    padding: 0;
    border: 0;
    background: none;
  }

  .moves button {
    height: 36px;
    padding: 0 16px;
  }

  .count {
    display: none;
  }
}

/* Below the navigation, which has two bars next to the sidebar */
@media (min-width: 960px) {
  .detail {
    scroll-margin-top: 112px;
  }
}

/* Steps taken with the keyboard */
.flow.instant,
.flow.instant :deep(*),
.flow.instant :deep(*)::before,
.flow.instant :deep(*)::after {
  scroll-behavior: auto !important;
  transition: none !important;
}

/* VitePress stops every transition here. Bring back the fade, which doesn't move. */
@media (prefers-reduced-motion: reduce) {
  .content,
  .label,
  .moves button {
    transform: none !important;
  }

  .flow:not(.instant) .content.current {
    transition: opacity 200ms var(--ease-out) !important;
  }
}
</style>
