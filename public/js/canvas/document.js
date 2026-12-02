import { createEmitter } from '../core/events.js';
import { elementType, isKnownKind } from './elements/index.js';

/**
 * The drawing's data and undo history. It doesn't use the page, so it can be
 * tested on its own.
 *
 * Node: { id, kind, x, y, label, color, ...fields for its element type }
 * Edge: { id, from, to, arrow, route, dashed, color, label }
 *   from/to  { node: id } when attached, or { x, y } when free
 *   arrow    "one", "both" or "none"
 *   route    "auto", "straight" or "elbow"
 *
 * Change items directly, then call `commit()` to add one undo step and report
 * the change, or `rollback()` to cancel it.
 */

export const CONTENT_VERSION = 1;
const HISTORY_LIMIT = 100;

export const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 12);

const ID_PATTERN = /^[\w-]{1,64}$/;
const ARROWS = ['one', 'both', 'none'];
const ROUTES = ['auto', 'straight', 'elbow'];
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isObject = (value) => typeof value === 'object' && value !== null;
const isId = (value) => typeof value === 'string' && ID_PATTERN.test(value);

/**
 * Bring saved content up to the current format, and keep only valid items so
 * a damaged or harmful file can't break the drawing. If the format changes,
 * raise CONTENT_VERSION and convert older versions here.
 */
export function upgradeContent(content) {
  const source = isObject(content) ? content : {};
  if ((source.version ?? 1) > CONTENT_VERSION) {
    throw new Error('This board was made with a newer version of Boardnotes.');
  }
  const nodes = cleanNodes(source.nodes);
  const edges = cleanEdges(source.edges, new Set(nodes.map((node) => node.id)));
  return { version: CONTENT_VERSION, nodes, edges };
}

function cleanNodes(nodes) {
  const result = [];
  const ids = new Set();
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (!isObject(node) || !isId(node.id) || ids.has(node.id) || !isKnownKind(node.kind)) continue;
    // Keep only text, numbers and true/false, which are safe to draw.
    const clean = {};
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string' || typeof value === 'boolean' || isNumber(value)) clean[key] = value;
    }
    // Missing or broken sizes get the default for that kind of item.
    for (const [key, value] of Object.entries(elementType(node.kind).create())) {
      if (isNumber(value) && !isNumber(clean[key])) clean[key] = value;
    }
    if (!isNumber(clean.x) || !isNumber(clean.y)) continue;
    if (typeof clean.label !== 'string') clean.label = '';
    ids.add(node.id);
    result.push(clean);
  }
  return result;
}

function cleanEdges(edges, nodeIds) {
  const cleanEnd = (end) => {
    if (!isObject(end)) return null;
    if ('node' in end) return nodeIds.has(end.node) ? { node: end.node } : null;
    return isNumber(end.x) && isNumber(end.y) ? { x: end.x, y: end.y } : null;
  };
  const result = [];
  const ids = new Set(nodeIds);
  for (const edge of Array.isArray(edges) ? edges : []) {
    if (!isObject(edge) || !isId(edge.id) || ids.has(edge.id)) continue;
    const from = cleanEnd(edge.from);
    const to = cleanEnd(edge.to);
    if (!from || !to) continue;
    ids.add(edge.id);
    result.push({
      id: edge.id,
      from,
      to,
      arrow: ARROWS.includes(edge.arrow) ? edge.arrow : 'one',
      route: ROUTES.includes(edge.route) ? edge.route : 'auto',
      dashed: edge.dashed === true,
      color: typeof edge.color === 'string' ? edge.color : 'slate',
      label: typeof edge.label === 'string' ? edge.label : '',
    });
  }
  return result;
}

export function createDocument() {
  const events = createEmitter();
  let nodes = [];
  let edges = [];
  let undoStack = [];
  let redoStack = [];
  let committed = serialize();

  function serialize() {
    return JSON.stringify({ version: CONTENT_VERSION, nodes, edges });
  }

  function restore(json) {
    ({ nodes, edges } = JSON.parse(json));
    committed = json;
  }

  function step(from, to) {
    if (!from.length) return;
    to.push(committed);
    restore(from.pop());
    events.emit('change');
  }

  return {
    on: events.on,
    get nodes() {
      return nodes;
    },
    get edges() {
      return edges;
    },
    node: (id) => nodes.find((node) => node.id === id),
    edge: (id) => edges.find((edge) => edge.id === id),

    load(content) {
      restore(JSON.stringify(upgradeContent(content)));
      undoStack = [];
      redoStack = [];
    },

    /** The last committed content. Leaves out changes still in progress. */
    toContent: () => JSON.parse(committed),

    commit() {
      const current = serialize();
      if (current === committed) return false;
      undoStack.push(committed);
      if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
      redoStack = [];
      committed = current;
      events.emit('change');
      return true;
    },
    rollback: () => restore(committed),

    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    undo: () => step(undoStack, redoStack),
    redo: () => step(redoStack, undoStack),

    addNode(node) {
      const added = { id: newId(), label: '', ...node };
      nodes.push(added);
      return added;
    },
    addEdge(edge) {
      const added = {
        id: newId(), arrow: 'one', route: 'auto', dashed: false, color: 'slate', label: '', ...edge,
      };
      edges.push(added);
      return added;
    },

    /** Remove items, along with any arrows attached to them. */
    remove(ids) {
      const removed = new Set(ids);
      nodes = nodes.filter((node) => !removed.has(node.id));
      edges = edges.filter(
        (edge) => ![edge.id, edge.from.node, edge.to.node].some((id) => removed.has(id)),
      );
    },

    /**
     * Copy items and the arrows between them. If a copied arrow is attached to
     * something that isn't copied, `detach(edge, end)` gives its free position.
     */
    copy(ids, detach) {
      const picked = new Set(ids);
      const isCopied = (end) => !end.node || (picked.has(end.node) && nodes.some((n) => n.id === end.node));
      const copiedEdges = edges
        .filter((edge) => {
          const connectsCopies = edge.from.node && edge.to.node && isCopied(edge.from) && isCopied(edge.to);
          return picked.has(edge.id) || connectsCopies;
        })
        .map((edge) => ({
          ...edge,
          from: isCopied(edge.from) ? edge.from : detach(edge, 'from'),
          to: isCopied(edge.to) ? edge.to : detach(edge, 'to'),
        }));
      return structuredClone({ nodes: nodes.filter((node) => picked.has(node.id)), edges: copiedEdges });
    },

    /** Add copied items, moved by dx and dy. Returns the new ids. */
    paste(copied, dx, dy) {
      const ids = new Map(copied.nodes.map((node) => [node.id, newId()]));
      const place = (end) =>
        end.node ? { node: ids.get(end.node) } : { x: end.x + dx, y: end.y + dy };
      const newNodes = copied.nodes.map((node) => ({
        ...structuredClone(node), id: ids.get(node.id), x: node.x + dx, y: node.y + dy,
      }));
      const newEdges = copied.edges.map((edge) => ({
        ...edge, id: newId(), from: place(edge.from), to: place(edge.to),
      }));
      nodes.push(...newNodes);
      edges.push(...newEdges);
      return [...newNodes, ...newEdges].map((item) => item.id);
    },
  };
}
