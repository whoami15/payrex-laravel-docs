<script setup lang="ts">
import HomeCode from "./HomeCode.vue";

// A shorter version of the first test in the Testing guide.
const lines: [string, string][][] = [
  [
    ["function", "it"],
    ["", "("],
    ["string", "'starts a checkout for the order'"],
    ["", ", "],
    ["keyword", "function"],
    ["", " () {"],
  ],
  [
    ["type", "    Payrex"],
    ["operator", "::"],
    ["function", "fake"],
    ["", "();"],
  ],
  [
    ["", "    $order"],
    ["operator", " = "],
    ["type", "Order"],
    ["operator", "::"],
    ["function", "factory"],
    ["", "()"],
    ["operator", "->"],
    ["function", "create"],
    ["", "(["],
    ["string", "'total'"],
    ["operator", " => "],
    ["number", "99900"],
    ["", "]);"],
  ],
  [
    ["", "    $this"],
    ["operator", "->"],
    ["function", "post"],
    ["", "("],
    ["function", "route"],
    ["", "("],
    ["string", "'checkout'"],
    ["", ", $order));"],
  ],
  [
    ["type", "    Payrex"],
    ["operator", "::"],
    ["function", "assertSent"],
    ["", "("],
    ["string", "'POST checkout_sessions'"],
    ["", ", ["],
  ],
  [
    ["string", "        'line_items.0.amount'"],
    ["operator", " => "],
    ["number", "99900"],
    ["", ","],
  ],
  [["", "    ]);"]],
  [["", "});"]],
];
</script>

<template>
  <div class="home-window bleed" aria-hidden="true">
    <div class="home-window-inner tests">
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
              d="M9.5 1.75V5h3.25M5.75 10l1.5 1.5 3-3.25"
              stroke="currentColor"
              stroke-width="1.25"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          CheckoutTest.php
        </span>
      </div>

      <HomeCode class="compact" :lines="lines" />

      <!-- The editor's test runner, docked under the file -->
      <div class="run">
        <span class="pass">PASS</span>
        <span class="suite">Tests\Feature\CheckoutTest</span>
        <span class="passed">✓ 1 passed</span>
        <span class="time">0.04s</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tests {
  display: flex;
  flex-direction: column;
}

/* The file and the runner share the 282px illustration height */
.compact {
  padding-top: 8px;
  padding-bottom: 6px;
}

.run {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: auto;
  padding: 8px 20px 8px 16px;
  border-top: 1px solid #2e2e32;
  background: #18181b;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  color: #d4d4d8;
}

.pass {
  padding: 0 6px;
  border-radius: 3px;
  font-weight: 700;
  color: #052e16;
  background: #4ade80;
}

.passed {
  color: #4ade80;
}

.time {
  color: #71717a;
}
</style>
