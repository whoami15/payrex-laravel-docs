<script setup lang="ts">
import HomeCode from "./HomeCode.vue";

// Listeners in an app, one per webhook event. The first is open.
const files = [
  "MarkOrderPaid.php",
  "SendRefundReceipt.php",
  "ReleaseReservedStock.php",
];

const lines: [string, string][][] = [
  [
    ["keyword", "final class "],
    ["type", "MarkOrderPaid"],
  ],
  [["", "{"]],
  [
    ["keyword", "    public function "],
    ["function", "handle"],
    ["", "("],
    ["type", "PaymentIntentSucceeded"],
    ["", " $event): "],
    ["keyword", "void"],
  ],
  [["", "    {"]],
  [
    ["", "        $intent"],
    ["hint", "PaymentIntent"],
    ["operator", " = "],
    ["", "$event"],
    ["operator", "->"],
    ["function", "data"],
    ["", "();"],
  ],
  [["", ""]],
  [
    ["type", "        Order"],
    ["operator", "::"],
    ["function", "query"],
    ["", "()"],
    ["operator", "->"],
    ["function", "whereKey"],
    ["", "($intent"],
    ["operator", "->"],
    ["function", "metadata"],
    ["", "("],
    ["string", "'order_id'"],
    ["", "))"],
  ],
  [
    ["operator", "            ->"],
    ["function", "where"],
    ["", "(["],
    ["string", "'status'"],
    ["operator", " => "],
    ["string", "'pending'"],
    ["", "])"],
  ],
  [
    ["operator", "            ->"],
    ["function", "where"],
    ["", "("],
    ["string", "'total'"],
    ["", ", $intent"],
    ["operator", "->"],
    ["", "amountReceived)"],
  ],
  [
    ["operator", "            ->"],
    ["function", "update"],
    ["", "(["],
    ["string", "'status'"],
    ["operator", " => "],
    ["string", "'paid'"],
    ["", "]);"],
  ],
  [["", "    }"]],
  [["", "}"]],
];
</script>

<template>
  <div class="home-window bleed" aria-hidden="true">
    <div class="home-window-inner">
      <div class="home-tabbar">
        <span
          v-for="(file, index) in files"
          :key="file"
          class="home-filetab"
          :class="{ muted: index > 0 }"
        >
          <svg viewBox="0 0 16 16" fill="none">
            <path
              d="M8.75 1.75 3.5 9h4l-.75 5.25L12 7H8l.75-5.25Z"
              stroke="currentColor"
              stroke-width="1.25"
              stroke-linejoin="round"
            />
          </svg>
          {{ file }}
        </span>
      </div>

      <HomeCode :lines="lines" />
    </div>
  </div>
</template>

<style scoped>
.home-filetab {
  flex: none;
}
</style>
