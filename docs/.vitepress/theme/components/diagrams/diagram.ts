export type Point = [number, number];

/**
 * - `status`: a status, in code font
 * - `success`: a status that ends in a payment, outlined in the brand colour
 * - `start`: the dot a status diagram starts from
 * - `outside`: an outcome that is not a status, such as a deleted draft
 * - `actor`: a participant at the top of a sequence diagram
 * - `activity`: something that happens between participants, such as 3DS
 */
export type NodeKind = "status" | "success" | "start" | "outside" | "actor" | "activity";

/** A box, placed by its centre. */
export interface DiagramNode {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: NodeKind;
  text?: string;
}

/**
 * Text placed by the baseline of its first line. Backticks mark code,
 * such as a method name.
 */
export interface DiagramText {
  x: number;
  y: number;
  lines: string[];
  anchor?: "start" | "middle" | "end";
}

/**
 * - `default`: a transition or a request
 * - `success`: a step that ends in a payment
 * - `reply`: a response, dashed
 * - `note`: a dotted line to a note, without an arrowhead
 */
export type EdgeKind = "default" | "success" | "reply" | "note";

export interface DiagramEdge {
  points: Point[];
  kind?: EdgeKind;
  label?: DiagramText;
}

/** A vertical line under a participant of a sequence diagram. */
export interface DiagramLifeline {
  x: number;
  top: number;
  bottom: number;
}

/** A rule across the diagram, with a label in the left margin for the rows below it. */
export interface DiagramBand {
  y: number;
  label: string;
}

export interface TextSegment {
  text: string;
  code: boolean;
}

const NODE_HEIGHT = 34;
const CODE_CHARACTER_WIDTH = 7.8;
const NODE_PADDING = 28;

export function status(text: string, x: number, y: number, kind: "status" | "success" = "status"): DiagramNode {
  return { text, x, y, width: Math.ceil(text.length * CODE_CHARACTER_WIDTH) + NODE_PADDING, height: NODE_HEIGHT, kind };
}

export function start(x: number, y: number): DiagramNode {
  return { x, y, width: 10, height: 10, kind: "start" };
}

export function box(
  kind: "outside" | "actor" | "activity",
  text: string,
  x: number,
  y: number,
  width: number,
  height = NODE_HEIGHT,
): DiagramNode {
  return { text, x, y, width, height, kind };
}

export function top(node: DiagramNode, offset = 0): Point {
  return [node.x + offset, node.y - node.height / 2];
}

export function bottom(node: DiagramNode, offset = 0): Point {
  return [node.x + offset, node.y + node.height / 2];
}

export function left(node: DiagramNode, offset = 0): Point {
  return [node.x - node.width / 2, node.y + offset];
}

export function right(node: DiagramNode, offset = 0): Point {
  return [node.x + node.width / 2, node.y + offset];
}

/**
 * Split a line at its backticks into plain and code segments.
 */
export function segments(line: string): TextSegment[] {
  return line
    .split("`")
    .map((text, index) => ({ text, code: index % 2 === 1 }))
    .filter((segment) => segment.text !== "");
}

/**
 * Draw a path through the points, rounding each corner.
 */
export function roundedPath(points: Point[], radius = 8): string {
  const [first, ...rest] = points;
  let path = `M ${first[0]} ${first[1]}`;

  rest.forEach((corner, index) => {
    const previous = points[index];
    const next = rest[index + 1];

    if (next === undefined) {
      path += ` L ${corner[0]} ${corner[1]}`;

      return;
    }

    const incoming = Math.hypot(corner[0] - previous[0], corner[1] - previous[1]);
    const outgoing = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
    const size = Math.min(radius, incoming / 2, outgoing / 2);

    const startX = corner[0] - ((corner[0] - previous[0]) / incoming) * size;
    const startY = corner[1] - ((corner[1] - previous[1]) / incoming) * size;
    const endX = corner[0] + ((next[0] - corner[0]) / outgoing) * size;
    const endY = corner[1] + ((next[1] - corner[1]) / outgoing) * size;

    path += ` L ${startX} ${startY} Q ${corner[0]} ${corner[1]} ${endX} ${endY}`;
  });

  return path;
}

const ARROW_LENGTH = 8;
const ARROW_HALF_WIDTH = 4;

/**
 * The line of an edge, stopped where its arrowhead begins, and the arrowhead.
 */
export function arrow(points: Point[], withHead: boolean): { line: string; head: string | null } {
  if (!withHead) {
    return { line: roundedPath(points), head: null };
  }

  const [fromX, fromY] = points[points.length - 2];
  const [toX, toY] = points[points.length - 1];
  const length = Math.hypot(toX - fromX, toY - fromY);
  const unitX = (toX - fromX) / length;
  const unitY = (toY - fromY) / length;
  const baseX = toX - unitX * ARROW_LENGTH;
  const baseY = toY - unitY * ARROW_LENGTH;

  const head =
    `M ${toX} ${toY}` +
    ` L ${baseX - unitY * ARROW_HALF_WIDTH} ${baseY + unitX * ARROW_HALF_WIDTH}` +
    ` L ${baseX + unitY * ARROW_HALF_WIDTH} ${baseY - unitX * ARROW_HALF_WIDTH} Z`;

  return { line: roundedPath([...points.slice(0, -1), [baseX, baseY]]), head };
}
