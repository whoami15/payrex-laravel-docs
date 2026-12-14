<script setup lang="ts">
import DiagramFigure from "./DiagramFigure.vue";
import { bottom, left, right, start, status, top } from "./diagram";
import type { DiagramEdge, DiagramText } from "./diagram";

const created = start(300, 16);
const awaitingPaymentMethod = status("awaiting_payment_method", 300, 76);
const awaitingNextAction = status("awaiting_next_action", 300, 176);
const awaitingCapture = status("awaiting_capture", 300, 286);
const succeeded = status("succeeded", 300, 396, "success");
const canceled = status("canceled", 520, 286);

const edges: DiagramEdge[] = [
  { points: [bottom(created), top(awaitingPaymentMethod)], label: { x: 310, y: 44, lines: ["`create()`"], anchor: "start" } },
  {
    points: [bottom(awaitingPaymentMethod), top(awaitingNextAction)],
    label: { x: 310, y: 131, lines: ["Authentication needed"], anchor: "start" },
  },
  {
    points: [bottom(awaitingNextAction), top(awaitingCapture)],
    label: { x: 310, y: 236, lines: ["Authenticated"], anchor: "start" },
  },
  {
    points: [left(awaitingPaymentMethod), [60, awaitingPaymentMethod.y], [60, awaitingCapture.y], left(awaitingCapture)],
    label: { x: 142, y: 278, lines: ["No authentication"] },
  },
  {
    points: [right(awaitingPaymentMethod), [canceled.x, awaitingPaymentMethod.y], top(canceled)],
    label: { x: 462, y: 68, lines: ["`cancel()`"] },
  },
  { points: [right(awaitingCapture), left(canceled)], label: { x: 425, y: 278, lines: ["`cancel()`"] } },
  {
    points: [bottom(awaitingCapture), top(succeeded)],
    kind: "success",
    label: { x: 290, y: 345, lines: ["`capture()`"], anchor: "end" },
  },
  { points: [bottom(awaitingCapture, 60), [360, 334], [410, 334]], kind: "note" },
];

const notes: DiagramText[] = [{ x: 418, y: 338, lines: ["Not captured in 7 days:", "PayRex releases the hold"], anchor: "start" }];
</script>

<template>
  <DiagramFigure
    :width="600"
    :height="430"
    title="Statuses of a held payment"
    description="create() makes a payment intent that is awaiting_payment_method. When the card needs authentication it becomes awaiting_next_action, and awaiting_capture once the customer authenticates; without authentication it goes straight to awaiting_capture. capture() makes it succeeded. cancel() makes an awaiting_payment_method or awaiting_capture intent canceled. A hold not captured within 7 days is released."
    :nodes="[created, awaitingPaymentMethod, awaitingNextAction, awaitingCapture, succeeded, canceled]"
    :edges="edges"
    :notes="notes"
  />
</template>
