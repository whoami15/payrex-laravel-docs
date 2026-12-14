<script setup lang="ts">
import DiagramFigure from "./DiagramFigure.vue";
import { bottom, left, right, start, status } from "./diagram";
import type { DiagramEdge } from "./diagram";

const created = start(16, 40);
const active = status("active", 140, 40);
const completed = status("completed", 440, 40, "success");
const expired = status("expired", 440, 120);

const edges: DiagramEdge[] = [
  { points: [right(created), left(active)], label: { x: 60, y: 31, lines: ["`create()`"] } },
  { points: [right(active), left(completed)], kind: "success", label: { x: 284, y: 31, lines: ["Customer pays"] } },
  {
    points: [bottom(active), [active.x, expired.y], left(expired)],
    label: { x: 270, y: 111, lines: ["`expire()`, or `expiresAt` passes"] },
  },
];
</script>

<template>
  <DiagramFigure
    :width="520"
    :height="150"
    title="Checkout session statuses"
    description="A new checkout session is active. It becomes completed when the customer pays, or expired when you call expire() or its expiresAt time passes."
    :nodes="[created, active, completed, expired]"
    :edges="edges"
  />
</template>
