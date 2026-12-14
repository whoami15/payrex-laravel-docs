<script setup lang="ts">
import DiagramFigure from "./DiagramFigure.vue";
import { bottom, box, left, right, start, status, top } from "./diagram";
import type { DiagramEdge } from "./diagram";

const created = start(12, 40);
const draft = status("draft", 125, 40);
const open = status("open", 320, 40);
const paid = status("paid", 535, 40, "success");
const deleted = box("outside", "Deleted", 125, 190, 84);
const voided = status("void", 320, 190);
const uncollectible = status("uncollectible", 530, 190);

const edges: DiagramEdge[] = [
  { points: [right(created), left(draft)], label: { x: 54, y: 31, lines: ["`create()`"] } },
  { points: [right(draft), left(open)], label: { x: 224, y: 31, lines: ["`finalize()`"] } },
  { points: [right(open), left(paid)], kind: "success", label: { x: 427, y: 31, lines: ["Customer pays"] } },
  { points: [bottom(draft), top(deleted)], label: { x: 133, y: 115, lines: ["`delete()`"], anchor: "start" } },
  { points: [bottom(open, -15), top(voided, -15)], label: { x: 297, y: 115, lines: ["`void()`"], anchor: "end" } },
  {
    points: [bottom(open, 15), [open.x + 15, 110], [uncollectible.x, 110], top(uncollectible)],
    label: { x: 432, y: 102, lines: ["`markUncollectible()`"] },
  },
  {
    points: [right(voided, -8), left(uncollectible, -8)],
    label: { x: 407, y: 164, lines: ["`markUncollectible()`"] },
  },
  { points: [left(uncollectible, 8), right(voided, 8)], label: { x: 407, y: 222, lines: ["`void()`"] } },
];
</script>

<template>
  <DiagramFigure
    :width="600"
    :height="235"
    title="Billing statement statuses"
    description="create() makes a draft. finalize() makes it open; a draft can be deleted instead. An open statement becomes paid when the customer pays, void with void(), or uncollectible with markUncollectible(). A void statement can be marked uncollectible, and an uncollectible one can be voided."
    :nodes="[created, draft, open, paid, deleted, voided, uncollectible]"
    :edges="edges"
  />
</template>
