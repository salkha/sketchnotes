import { CANVAS, colorOf } from './colors.js';
import { clamp, distanceToSegment, inflate, rayExit } from './geometry.js';
import { textMarkup, wrapText } from './text.js';

// How arrows and lines are routed and drawn. An end is { point, rect,
// isContainer }. `rect` is null when the end isn't attached to anything.

const LABEL = { size: 12, weight: 500, lineHeight: 16 };
const LABEL_MAX_WIDTH = 180;
const LABEL_GAP = 5;
const GAP = 4; // Space between an arrow and the item it's attached to.
const CORNER = 8;
const HEAD = { length: 9, width: 4.5 };
const MIN_ELBOW_SPACE = 28;
const STRAIGHTEN_WITHIN = 12; // Straighten bends smaller than this.

/** The route used: "auto" bends only when both ends are attached. */
export function effectiveRoute(edge) {
  if (edge.route !== 'auto') return edge.route;
  return edge.from.node && edge.to.node ? 'elbow' : 'straight';
}

/**
 * The points an arrow passes through. `offset` separates arrows between the
 * same two items, and `flip` keeps it on the same side in both directions.
 */
export function routePoints(route, from, to, offset = 0, flip = false) {
  const elbow = route === 'elbow' ? elbowPoints(from, to, offset) : null;
  return elbow ?? straightPoints(from, to, flip ? -offset : offset);
}

function straightPoints(from, to, offset) {
  const dx = to.point.x - from.point.x;
  const dy = to.point.y - from.point.y;
  const length = Math.hypot(dx, dy) || 1;
  const dir = { x: dx / length, y: dy / length };
  const shift = (p) => ({ x: p.x - dir.y * offset, y: p.y + dir.x * offset });
  const start = shift(from.point);
  const end = shift(to.point);
  const back = { x: -dir.x, y: -dir.y };

  let trimStart = from.rect ? rayExit(inflate(from.rect, GAP), start, dir) : 0;
  let trimEnd = to.rect ? rayExit(inflate(to.rect, GAP), end, back) : 0;
  if (trimStart + trimEnd >= length) {
    // One item is inside or on top of the other, so use a box's middle instead.
    if (from.isContainer) trimStart = 0;
    if (to.isContainer) trimEnd = 0;
    if (trimStart + trimEnd >= length) trimStart = trimEnd = length / 2;
  }
  return [
    { x: start.x + dir.x * trimStart, y: start.y + dir.y * trimStart },
    { x: end.x + back.x * trimEnd, y: end.y + back.y * trimEnd },
  ];
}

/** A route with right-angle bends, or null if there isn't enough room. */
function elbowPoints(from, to, offset) {
  const a = from.rect ?? { ...from.point, w: 0, h: 0 };
  const b = to.rect ?? { ...to.point, w: 0, h: 0 };
  const spaceX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const spaceY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  if (Math.max(spaceX, spaceY) < MIN_ELBOW_SPACE) return null;

  // Work along the axis with more space. `main` is that axis, `cross` the other.
  const horizontal = spaceX >= spaceY;
  const [main, cross, mainSize, crossSize] = horizontal ? ['x', 'y', 'w', 'h'] : ['y', 'x', 'h', 'w'];
  const direction = to.point[main] > from.point[main] ? 1 : -1;

  const edgeOf = (end, rect, side) => {
    if (!end.rect) return end.point[main];
    return side > 0 ? rect[main] + rect[mainSize] + GAP : rect[main] - GAP;
  };
  const crossOf = (end, rect) => {
    if (!end.rect) return end.point[cross];
    const limit = Math.max(0, rect[crossSize] / 2 - 10);
    return end.point[cross] + clamp(offset, -limit, limit);
  };

  const start = edgeOf(from, a, direction);
  const end = edgeOf(to, b, -direction);
  let startCross = crossOf(from, a);
  let endCross = crossOf(to, b);
  const bend = endCross - startCross;
  const point = (m, c) => (horizontal ? { x: m, y: c } : { x: c, y: m });

  if (Math.abs(bend) < STRAIGHTEN_WITHIN && (from.rect || to.rect || bend === 0)) {
    if (from.rect && to.rect) startCross = endCross = (startCross + endCross) / 2;
    else if (from.rect) startCross = endCross;
    else endCross = startCross;
    return [point(start, startCross), point(end, endCross)];
  }
  // Move the middle section too, so parallel arrows don't cross.
  const room = Math.max(0, Math.abs(end - start) / 2 - HEAD.length - 2);
  const middle = (start + end) / 2 - clamp(offset, -room, room) * direction * Math.sign(bend);
  return [
    point(start, startCross),
    point(middle, startCross),
    point(middle, endCross),
    point(end, endCross),
  ];
}

/** Everything needed to draw, select and label an arrow. */
export function connectorGeometry(edge, from, to, { offset = 0, flip = false } = {}) {
  const points = routePoints(effectiveRoute(edge), from, to, offset, flip);
  return { points, label: labelLayout(edge, points, offset) };
}

/** Place the label next to the longest section, so it doesn't cover the line. */
function labelLayout(edge, points, offset) {
  const { lines, width } = wrapText(edge.label, { ...LABEL, maxWidth: LABEL_MAX_WIDTH });
  const height = lines.length * LABEL.lineHeight;

  let longest = { length: -1 };
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length > longest.length) longest = { a, b, length };
  }
  const { a, b, length } = longest;
  let normal = length ? { x: -(b.y - a.y) / length, y: (b.x - a.x) / length } : { x: 0, y: -1 };
  // Prefer above a horizontal line and right of a vertical one. A parallel
  // arrow on the other side gets its label on that side instead.
  const preferred = normal.x * 0.6 - normal.y;
  if (preferred < 0) normal = { x: -normal.x, y: -normal.y };
  const isLowerOrLeft = Math.abs(normal.y) >= Math.abs(normal.x) ? offset > 0 : offset < 0;
  if (isLowerOrLeft) normal = { x: -normal.x, y: -normal.y };

  const distance = (Math.abs(normal.x) * width + Math.abs(normal.y) * height) / 2 + LABEL_GAP;
  const x = (a.x + b.x) / 2 + normal.x * distance;
  const y = (a.y + b.y) / 2 + normal.y * distance - height / 2;
  return {
    ...LABEL, lines, width, maxWidth: LABEL_MAX_WIDTH,
    x, y, align: 'middle', color: CANVAS.text,
    box: { x: x - width / 2, y, w: width, h: height },
  };
}

export function connectorContains({ points, label }, text, p, tolerance) {
  const { box } = label;
  const onLabel = text && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
  return onLabel || points.some((point, i) => i > 0 && distanceToSegment(p, points[i - 1], point) <= tolerance);
}

/** SVG path data with rounded corners. */
export function roundedPath(points) {
  let path = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const corner = points[i];
    const before = moveToward(corner, points[i - 1], CORNER);
    const after = moveToward(corner, points[i + 1], CORNER);
    path += `L${before.x} ${before.y}Q${corner.x} ${corner.y} ${after.x} ${after.y}`;
  }
  const last = points[points.length - 1];
  return `${path}L${last.x} ${last.y}`;
}

/** A point `distance` from `from` toward `to`, but no more than halfway. */
function moveToward(from, to, distance) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const t = Math.min(distance / length, 0.5);
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

export function connectorMarkup(edge, { points, label }, { color, hideLabel = false } = {}) {
  const ink = color ?? colorOf(edge.color).ink;
  const line = [...points];
  let heads = '';
  const addHead = (tipIndex, nextIndex) => {
    const tip = points[tipIndex];
    const next = points[nextIndex];
    const length = Math.hypot(next.x - tip.x, next.y - tip.y);
    if (length < 1) return;
    const dir = { x: (next.x - tip.x) / length, y: (next.y - tip.y) / length };
    const base = { x: tip.x + dir.x * HEAD.length, y: tip.y + dir.y * HEAD.length };
    const left = { x: base.x - dir.y * HEAD.width, y: base.y + dir.x * HEAD.width };
    const right = { x: base.x + dir.y * HEAD.width, y: base.y - dir.x * HEAD.width };
    heads += `<path d="M${tip.x} ${tip.y}L${left.x} ${left.y}L${right.x} ${right.y}Z" fill="${ink}" stroke="${ink}" stroke-width="1" stroke-linejoin="round"/>`;
    // End the line inside the arrowhead, so it doesn't stick out of the tip.
    line[tipIndex] = moveToward(tip, next, HEAD.length - 1);
  };
  const last = points.length - 1;
  if (edge.arrow !== 'none') addHead(last, last - 1);
  if (edge.arrow === 'both') addHead(0, 1);

  const dash = edge.dashed ? ' stroke-dasharray="6 5"' : '';
  const path = `<path d="${roundedPath(line)}" fill="none" stroke="${ink}" stroke-width="1.75"${dash}/>`;
  const text = edge.label && !hideLabel ? textMarkup({ ...label, outline: CANVAS.background }) : '';
  return path + heads + text;
}
