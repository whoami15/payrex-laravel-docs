<script setup lang="ts">
import { computed, useId } from "vue";
import { arrow, segments } from "./diagram";
import type { DiagramBand, DiagramEdge, DiagramLifeline, DiagramNode, DiagramText } from "./diagram";

const props = withDefaults(
  defineProps<{
    width: number;
    height: number;
    title: string;
    description: string;
    nodes: DiagramNode[];
    edges: DiagramEdge[];
    notes?: DiagramText[];
    lifelines?: DiagramLifeline[];
    bands?: DiagramBand[];
  }>(),
  { notes: () => [], lifelines: () => [], bands: () => [] },
);

const LINE_HEIGHT = 17;

const id = useId();

const drawnEdges = computed(() =>
  props.edges.map((edge) => ({
    kind: edge.kind ?? "default",
    ...arrow(edge.points, edge.kind !== "note"),
  })),
);

const texts = computed(() => [
  ...props.edges.flatMap((edge) => (edge.label ? [edge.label] : [])),
  ...props.notes,
]);

const minWidth = computed(() => Math.round(props.width * 0.85));
</script>

<template>
  <figure class="diagram">
    <svg
      :viewBox="`0 0 ${width} ${height}`"
      :style="{ maxWidth: `${width}px`, minWidth: `${minWidth}px` }"
      role="img"
      :aria-labelledby="`${id}-title ${id}-desc`"
    >
      <title :id="`${id}-title`">{{ title }}</title>
      <desc :id="`${id}-desc`">{{ description }}</desc>

      <g v-for="band in bands" :key="band.y" class="band">
        <line x1="0" :y1="band.y" :x2="width" :y2="band.y" />
        <text x="0" :y="band.y + 20">{{ band.label }}</text>
      </g>

      <line
        v-for="lifeline in lifelines"
        :key="lifeline.x"
        class="lifeline"
        :x1="lifeline.x"
        :y1="lifeline.top"
        :x2="lifeline.x"
        :y2="lifeline.bottom"
      />

      <g v-for="(edge, index) in drawnEdges" :key="index" :class="['edge', `edge-${edge.kind}`]">
        <path class="edge-line" :d="edge.line" />
        <path v-if="edge.head" class="edge-head" :d="edge.head" />
      </g>

      <g v-for="(node, index) in nodes" :key="index" :class="['node', `node-${node.kind}`]">
        <circle v-if="node.kind === 'start'" :cx="node.x" :cy="node.y" :r="node.width / 2" />
        <template v-else>
          <rect
            :x="node.x - node.width / 2"
            :y="node.y - node.height / 2"
            :width="node.width"
            :height="node.height"
            rx="6"
          />
          <text :x="node.x" :y="node.y" text-anchor="middle" dominant-baseline="central">{{ node.text }}</text>
        </template>
      </g>

      <g v-for="(text, index) in texts" :key="index" class="label">
        <text
          v-for="(line, lineIndex) in text.lines"
          :key="lineIndex"
          :x="text.x"
          :y="text.y + lineIndex * LINE_HEIGHT"
          :text-anchor="text.anchor ?? 'middle'"
        >
          <tspan v-for="(segment, segmentIndex) in segments(line)" :key="segmentIndex" :class="{ code: segment.code }">{{ segment.text }}</tspan>
        </text>
      </g>
    </svg>
  </figure>
</template>

<style scoped>
.diagram {
  margin: 16px -24px;
  padding: 24px 16px;
  background-color: var(--vp-code-block-bg);
  overflow-x: auto;
  transition: background-color 0.5s;
}

@media (min-width: 640px) {
  .diagram {
    margin: 16px 0;
    border-radius: 8px;
  }
}

svg {
  display: block;
  width: 100%;
  height: auto;
  margin: 0 auto;
}

text {
  font-family: var(--vp-font-family-base);
  font-size: 13px;
  fill: var(--vp-c-text-2);
  white-space: pre;
}

.code {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
}

.label text {
  paint-order: stroke;
  stroke: var(--vp-code-block-bg);
  stroke-width: 5px;
  stroke-linejoin: round;
  transition: stroke 0.5s;
}

.edge-line {
  fill: none;
  stroke: var(--vp-c-text-3);
  stroke-width: 1.5;
}

.edge-head {
  fill: var(--vp-c-text-3);
}

.edge-success .edge-line {
  stroke: var(--vp-c-brand-1);
}

.edge-success .edge-head {
  fill: var(--vp-c-brand-1);
}

.edge-reply .edge-line {
  stroke-dasharray: 5 4;
}

.edge-note .edge-line {
  stroke-dasharray: 2 3;
}

.node rect {
  fill: var(--vp-c-bg);
  stroke: var(--vp-c-border);
  stroke-width: 1;
}

.node-status text,
.node-success text {
  font-family: var(--vp-font-family-mono);
  fill: var(--vp-c-text-1);
}

.node-success rect {
  fill: var(--vp-c-brand-soft);
  stroke: var(--vp-c-brand-1);
}

.node-start circle {
  fill: var(--vp-c-text-2);
}

.node-outside rect {
  fill: none;
  stroke-dasharray: 4 3;
}

.node-actor text {
  font-weight: 600;
  fill: var(--vp-c-text-1);
}

.node-activity rect {
  fill: var(--vp-c-gray-3);
  stroke: none;
}

.lifeline {
  stroke: var(--vp-c-border);
  stroke-width: 1;
}

.band line {
  stroke: var(--vp-c-divider);
  stroke-width: 1;
}

.band text {
  font-size: 12px;
  font-weight: 600;
}
</style>
