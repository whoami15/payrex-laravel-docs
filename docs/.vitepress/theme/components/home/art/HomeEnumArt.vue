<script setup lang="ts">
import HomeCode from "./HomeCode.vue";

const cases = [
  { name: "AwaitingPaymentMethod", value: "awaiting_payment_method" },
  { name: "AwaitingNextAction", value: "awaiting_next_action" },
  { name: "AwaitingCapture", value: "awaiting_capture" },
  { name: "Processing", value: "processing" },
  { name: "Succeeded", value: "succeeded" },
  { name: "Canceled", value: "canceled" },
];

const lines: [string, string][][] = [
  [
    ["", "$status"],
    ["operator", " = "],
    ["type", "Payrex"],
    ["operator", "::"],
    ["function", "paymentIntents"],
    ["", "()"],
    ["operator", "->"],
    ["function", "retrieve"],
    ["", "($id)"],
    ["operator", "->"],
    ["", "status;"],
  ],
  [
    ["keyword", "if"],
    ["", " ($status "],
    ["operator", "==="],
    ["", " "],
    ["type", "PaymentIntentStatus"],
    ["operator", "::"],
    ["caret", ""],
  ],
];
</script>

<template>
  <div class="home-window bleed" aria-hidden="true">
    <div class="home-window-inner">
      <div class="home-tabbar">
        <span class="home-filetab">
          <svg viewBox="0 0 16 16" fill="none">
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
          OrderController.php
        </span>
      </div>

      <HomeCode :lines="lines">
        <ul class="suggestions">
          <li
            v-for="item in cases"
            :key="item.name"
            :class="{ selected: item.name === 'Succeeded' }"
          >
            <span class="glyph">e</span>
            <span class="name">{{ item.name }}</span>
            <span class="value">{{ item.value }}</span>
          </li>
        </ul>
      </HomeCode>
    </div>
  </div>
</template>

<style scoped>
/*
 * The completion list opens below the second line, with its names lined
 * up under "PaymentIntentStatus": the 52px gutter, 16 characters into the
 * line, less the list's padding, the glyph and the gap before the name.
 */
.suggestions {
  position: absolute;
  top: 58px;
  left: calc(52px + 16ch - 37px);
  margin: 0;
  padding: 4px;
  list-style: none;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg-elv);
  box-shadow: 0 12px 32px -8px rgba(0, 0, 0, 0.18);
  line-height: 21px;
}

.suggestions li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px 0 8px;
  border-radius: 4px;
}

.suggestions li.selected {
  background: var(--vp-c-brand-soft);
}

.glyph {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 3px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 11px;
  line-height: 16px;
  text-align: center;
}

.name {
  color: var(--vp-c-text-1);
}

/* The case's value, the string PayRex sends */
.value {
  margin-left: auto;
  padding-left: 24px;
  font-size: 11.5px;
  color: var(--vp-c-text-3);
}

/* Narrow illustrations cut the list off at the right edge: drop the values */
@container (max-width: 540px) {
  .value {
    display: none;
  }

  .suggestions li {
    padding-right: 24px;
  }
}
</style>
