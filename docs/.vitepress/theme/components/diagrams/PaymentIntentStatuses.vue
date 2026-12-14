<script setup lang="ts">
import DiagramFigure from "./DiagramFigure.vue";
import { bottom, left, right, start, status, top } from "./diagram";
import type { DiagramEdge } from "./diagram";

const created = start(300, 14);
const awaitingPaymentMethod = status("awaiting_payment_method", 300, 76);
const awaitingNextAction = status("awaiting_next_action", 300, 176);
const processing = status("processing", 100, 290);
const awaitingCapture = status("awaiting_capture", 490, 290);
const succeeded = status("succeeded", 300, 400, "success");
const canceled = status("canceled", 510, 400);

const edges: DiagramEdge[] = [
  { points: [bottom(created), top(awaitingPaymentMethod)], label: { x: 310, y: 44, lines: ["`create()`"], anchor: "start" } },
  {
    points: [bottom(awaitingPaymentMethod), top(awaitingNextAction)],
    label: { x: 310, y: 131, lines: ["Authentication needed"], anchor: "start" },
  },
  {
    points: [left(awaitingPaymentMethod), [80, awaitingPaymentMethod.y], top(processing, -20)],
    label: { x: 138, y: 68, lines: ["No authentication"] },
  },
  {
    points: [left(awaitingNextAction), [125, awaitingNextAction.y], top(processing, 25)],
    label: { x: 133, y: 232, lines: ["Authenticated"], anchor: "start" },
  },
  {
    points: [right(awaitingPaymentMethod), [530, awaitingPaymentMethod.y], top(awaitingCapture, 40)],
    label: { x: 467, y: 68, lines: ["No authentication"] },
  },
  {
    points: [right(awaitingNextAction), [455, awaitingNextAction.y], top(awaitingCapture, -35)],
    label: { x: 447, y: 232, lines: ["Authenticated"], anchor: "end" },
  },
  {
    points: [bottom(processing), [processing.x, succeeded.y], left(succeeded)],
    kind: "success",
    label: { x: 175, y: 392, lines: ["Payment completes"] },
  },
  {
    points: [left(processing), [12, processing.y], [12, 34], [222, 34], top(awaitingPaymentMethod, -78)],
    label: { x: 117, y: 26, lines: ["Payment fails"] },
  },
  {
    points: [bottom(awaitingCapture, -55), [435, succeeded.y], right(succeeded)],
    kind: "success",
    label: { x: 427, y: 350, lines: ["`capture()`"], anchor: "end" },
  },
  {
    points: [bottom(awaitingCapture, 15), top(canceled, -5)],
    label: { x: 513, y: 350, lines: ["`cancel()`"], anchor: "start" },
  },
  {
    points: [top(awaitingPaymentMethod, 78), [378, 34], [588, 34], [588, canceled.y], right(canceled)],
    label: { x: 483, y: 26, lines: ["`cancel()`"] },
  },
];
</script>

<template>
  <DiagramFigure
    :width="600"
    :height="430"
    title="Payment intent statuses"
    description="create() makes a payment intent that is awaiting_payment_method. When the customer submits a payment method that needs authentication, it becomes awaiting_next_action. Without authentication, or once the customer authenticates, it becomes processing, or awaiting_capture for a card held with manual capture. A processing intent becomes succeeded when the payment completes, or awaiting_payment_method again when it fails. capture() makes an awaiting_capture intent succeeded. cancel() makes an awaiting_payment_method or awaiting_capture intent canceled."
    :nodes="[created, awaitingPaymentMethod, awaitingNextAction, processing, awaitingCapture, succeeded, canceled]"
    :edges="edges"
  />
</template>
