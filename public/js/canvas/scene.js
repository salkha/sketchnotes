import { connectorContains, connectorGeometry } from './connectors.js';
import { elementType } from './elements/index.js';
import { centerOf, contains, containsRect, rectFromPoints, union } from './geometry.js';

export const GRID = 8;
export const snap = (value) => Math.round(value / GRID) * GRID;

const PARALLEL_SPACING = 22;

/** Works out where everything is: positions, sizes and what's under a point. */
export function createScene(doc) {
  const layout = (node) => elementType(node.kind).layout(node);
  const rectOf = (node) => layout(node).body;
  const isContainer = (node) => Boolean(elementType(node.kind).isContainer);
  const areaOf = (node) => rectOf(node).w * rectOf(node).h;

  /** Back to front. Smaller boxes go in front of larger ones. */
  function drawOrder() {
    const boxes = doc.nodes.filter(isContainer).sort((a, b) => areaOf(b) - areaOf(a));
    return [...boxes, ...doc.nodes.filter((node) => !isContainer(node))];
  }

  function resolveEnd(end) {
    if (!end.node) return { point: { x: end.x, y: end.y }, rect: null };
    const node = doc.node(end.node);
    if (!node) return null;
    const rect = rectOf(node);
    return { point: centerOf(rect), rect, isContainer: isContainer(node) };
  }

  /** Spread out arrows that connect the same two items. */
  function spacing(edge) {
    const { from, to } = edge;
    if (!from.node || !to.node) return {};
    const siblings = doc.edges.filter(
      (other) =>
        (other.from.node === from.node && other.to.node === to.node) ||
        (other.from.node === to.node && other.to.node === from.node),
    );
    if (!siblings.includes(edge)) siblings.push(edge); // An arrow being drawn.
    const position = siblings.indexOf(edge) - (siblings.length - 1) / 2;
    return { offset: position * PARALLEL_SPACING, flip: from.node > to.node };
  }

  /** An arrow's geometry, or null if something it's attached to is missing. */
  function connector(edge) {
    const from = resolveEnd(edge.from);
    const to = resolveEnd(edge.to);
    return from && to ? connectorGeometry(edge, from, to, spacing(edge)) : null;
  }

  function connectorRect(edge) {
    const geometry = connector(edge);
    if (!geometry) return null;
    const boxes = geometry.points.slice(1).map((point, i) => rectFromPoints(geometry.points[i], point));
    return union(edge.label ? [...boxes, geometry.label.box] : boxes);
  }

  /**
   * Whether an arrow points right. Arrows that run more up and down than
   * sideways count as pointing right when they point down, like reading order.
   */
  function pointsForward(edge) {
    const from = resolveEnd(edge.from)?.point;
    const to = resolveEnd(edge.to)?.point;
    if (!from || !to) return true;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    return Math.abs(dx) >= Math.abs(dy) ? dx >= 0 : dy >= 0;
  }

  /** Turn an arrow around if needed, so it points "right" or "left". */
  function pointEdge(edge, direction) {
    if (pointsForward(edge) !== (direction === 'right')) [edge.from, edge.to] = [edge.to, edge.from];
  }

  /** The id of the front item at a point, or null. */
  function hitTest(point, tolerance) {
    const nodes = drawOrder().reverse();
    const isHit = (node) => contains(rectOf(node), point);
    const item = nodes.find((node) => !isContainer(node) && isHit(node));
    if (item) return item.id;
    const edge = doc.edges.findLast((candidate) => {
      const geometry = connector(candidate);
      return geometry && connectorContains(geometry, candidate.label, point, tolerance);
    });
    if (edge) return edge.id;
    return nodes.find((node) => isContainer(node) && isHit(node))?.id ?? null;
  }

  function nodeAt(point, accept = () => true) {
    return drawOrder().findLast((node) => contains(rectOf(node), point) && accept(node));
  }

  /**
   * Where an arrow's end goes when dropped at a point: an item or a free spot.
   * Returns null if it was dropped on the item at its other end.
   */
  function dropTarget(point, otherEnd) {
    const other = otherEnd.node && doc.node(otherEnd.node);
    if (other && contains(rectOf(other), point)) return null;
    // Don't attach to a box that already contains the other end.
    const otherPoint = other ? centerOf(rectOf(other)) : null;
    const target = nodeAt(
      point,
      (node) => !(otherPoint && isContainer(node) && contains(rectOf(node), otherPoint)),
    );
    return target ? { node: target.id } : { x: snap(point.x), y: snap(point.y) };
  }

  /** The given nodes, plus everything inside any boxes among them. */
  function withContents(ids) {
    const result = new Set(ids.filter((id) => doc.node(id)));
    for (const id of [...result]) {
      const box = doc.node(id);
      if (!isContainer(box)) continue;
      const area = rectOf(box);
      for (const node of doc.nodes) {
        const rect = rectOf(node);
        const isInside = isContainer(node) ? containsRect(area, rect) : contains(area, centerOf(rect));
        if (node !== box && isInside) result.add(node.id);
      }
    }
    return result;
  }

  /** Everything with an x and y that moves with these items, including free arrow ends. */
  function movableParts(ids) {
    const nodes = [...withContents(ids)].map((id) => doc.node(id));
    const boxes = nodes.filter((node) => ids.includes(node.id) && isContainer(node)).map(rectOf);
    const ends = doc.edges.flatMap((edge) =>
      [edge.from, edge.to].filter(
        (end) => !end.node && (ids.includes(edge.id) || boxes.some((box) => contains(box, end))),
      ),
    );
    return [...nodes, ...ends];
  }

  /** Items inside a selection rectangle. */
  function itemsIn(area) {
    const nodes = doc.nodes.filter((node) => containsRect(area, rectOf(node)));
    const edges = doc.edges.filter((edge) => {
      const geometry = connector(edge);
      return geometry && geometry.points.every((point) => contains(area, point));
    });
    return [...nodes, ...edges].map((item) => item.id);
  }

  /** A rectangle around the given items, or the whole drawing. Null if empty. */
  function bounds(ids) {
    const included = (item) => !ids || ids.includes(item.id);
    const rects = [
      ...doc.nodes.filter(included).map(rectOf),
      ...doc.edges.filter(included).map(connectorRect),
    ];
    return union(rects.filter(Boolean));
  }

  return {
    layout, rectOf, isContainer, drawOrder, connector, pointsForward, pointEdge,
    hitTest, nodeAt, dropTarget, withContents, movableParts, itemsIn, bounds,
  };
}
