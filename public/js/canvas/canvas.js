import { createEmitter } from '../core/events.js';
import { createDocument } from './document.js';
import { elementType } from './elements/index.js';
import { centerOf, inflate, overlaps, union } from './geometry.js';
import { CONNECTOR_TOOLS, createInteractions } from './interactions.js';
import { createLabelEditor } from './label-editor.js';
import { createScene, snap } from './scene.js';
import { clearTextCache } from './text.js';
import { createView } from './view.js';

const PASTE_OFFSET = 24;
const FREE_ARROW_LENGTH = 160;

/**
 * The drawing board. The rest of the app only uses what's returned here.
 *
 * Events:
 *   change(content)  The drawing changed and should be saved.
 *   selection        The selection, or something in it, changed.
 *   tool             The active tool changed.
 *   zoom             The zoom level changed.
 */
export function createCanvas({ stage, svg, icons }) {
  const events = createEmitter();
  const doc = createDocument();
  const scene = createScene(doc);

  // Temporary state that isn't saved.
  const state = {
    tool: 'select',
    selection: new Set(),
    hover: null, // Item showing connection dots.
    target: null, // Item an arrow would attach to.
    draft: null, // Arrow being drawn.
    marquee: null, // Selection rectangle.
    editing: null, // Item whose label is being edited.
    busy: false, // Something is being dragged.
  };

  let lastZoom = null;
  let editor = null;
  const view = createView({
    stage, svg, doc, scene, state, icons,
    onCamera(camera) {
      editor?.place();
      if (camera.zoom === lastZoom) return;
      lastZoom = camera.zoom;
      events.emit('zoom');
    },
  });
  editor = createLabelEditor({ stage, svg, doc, scene, view, state, onClose: refreshSelection });
  const interactions = createInteractions({
    svg, doc, scene, view, state, editor, select,
    addText: (position) => addElement('text', {}, position),
    // Like most drawing apps, go back to Select after drawing one arrow.
    onConnectorAdded: () => setTool('select'),
  });

  doc.on('change', () => {
    refreshSelection();
    events.emit('change', doc.toContent());
  });
  icons.on('change', view.reset);

  // --- Selection and tools ---

  const selectedIds = () => [...state.selection];

  function select(ids) {
    const next = new Set(ids);
    const isSame = next.size === state.selection.size && [...next].every((id) => state.selection.has(id));
    if (isSame) return;
    state.selection = next;
    view.invalidate();
    events.emit('selection');
  }

  /** Drop removed items from the selection and update anything that shows it. */
  function refreshSelection() {
    state.selection = new Set(selectedIds().filter((id) => doc.node(id) ?? doc.edge(id)));
    view.invalidate();
    events.emit('selection');
  }

  function setTool(tool) {
    interactions.cancel();
    Object.assign(state, { tool, hover: null, target: null });
    svg.dataset.tool = tool;
    view.invalidate();
    events.emit('tool');
  }

  // --- Adding items ---

  /** Find space for a new item, starting in the middle of the screen. */
  function findSpace({ w, h }) {
    const middle = centerOf(view.visibleArea());
    const items = doc.nodes.filter((node) => !scene.isContainer(node)).map(scene.rectOf);
    const steps = [0, 1, -1, 2, -2];
    for (const row of steps) {
      for (const column of steps) {
        const center = { x: middle.x + column * (w + 72), y: middle.y + row * (h + 56) };
        const area = inflate({ x: center.x - w / 2, y: center.y - h / 2, w, h }, 16);
        if (!items.some((item) => overlaps(item, area))) return center;
      }
    }
    const shift = (doc.nodes.length % 6) * PASTE_OFFSET;
    return { x: middle.x + shift, y: middle.y + shift };
  }

  /**
   * Add an item. `position` is a mouse position ({ clientX, clientY }). Without
   * it, the item goes where there's space.
   */
  function addElement(kind, options = {}, position = null) {
    editor.close();
    setTool('select');
    const type = elementType(kind);
    const fields = { label: '', ...type.create(options), kind, x: 0, y: 0 };
    const { w, h } = scene.rectOf(fields);
    let center = position && view.toBoard(position);
    center ??= type.isContainer ? centerOf(view.visibleArea()) : findSpace({ w, h });
    const node = doc.addNode({ ...fields, x: snap(center.x - w / 2), y: snap(center.y - h / 2) });
    select([node.id]);
    // Items that start empty are saved once they have text.
    if (type.editOnAdd) editor.open(node.id);
    else doc.commit();
    view.invalidate();
  }

  /**
   * Add an arrow that isn't attached yet, so its ends can be dragged onto items.
   * `tool` is one of CONNECTOR_TOOLS, such as "left".
   */
  function addFreeConnector(tool, position) {
    editor.close();
    setTool('select');
    const { arrow, points } = CONNECTOR_TOOLS[tool];
    const center = view.toBoard(position);
    const y = snap(center.y);
    const edge = doc.addEdge({
      arrow,
      from: { x: snap(center.x - FREE_ARROW_LENGTH / 2), y },
      to: { x: snap(center.x + FREE_ARROW_LENGTH / 2), y },
    });
    if (points) scene.pointEdge(edge, points);
    doc.commit();
    select([edge.id]);
  }

  // --- Copy and paste ---

  let clipboard = null;
  let pasteCount = 0;

  function copyItems() {
    const ids = [...new Set([...selectedIds(), ...scene.withContents(selectedIds())])];
    return doc.copy(ids, (edge, end) => {
      const { points } = scene.connector(edge);
      const { x, y } = end === 'from' ? points[0] : points.at(-1);
      return { x, y };
    });
  }

  function pasteItems(copied, offset) {
    const freeEnds = copied.edges
      .flatMap((edge) => [edge.from, edge.to])
      .filter((end) => !end.node)
      .map((end) => ({ x: end.x, y: end.y, w: 0, h: 0 }));
    const area = union([...copied.nodes.map(scene.rectOf), ...freeEnds]);
    if (!area) return;
    let [dx, dy] = [offset, offset];
    // If the copies would be off screen (e.g. on another board), center them.
    const visible = view.visibleArea();
    if (!overlaps({ ...area, x: area.x + dx, y: area.y + dy }, visible)) {
      dx = snap(centerOf(visible).x - centerOf(area).x);
      dy = snap(centerOf(visible).y - centerOf(area).y);
    }
    const ids = doc.paste(copied, dx, dy);
    doc.commit();
    select(ids);
  }

  return {
    on: events.on,

    /** Show a board's drawing and clear the undo history. */
    load(content) {
      editor.close();
      interactions.cancel();
      doc.load(content);
      state.hover = null;
      setTool('select');
      refreshSelection();
      view.reset();
      view.fit();
    },

    /** Finish any label being edited and cancel any drag. */
    settle() {
      editor.close();
      interactions.cancel();
    },

    /** Redraw text once fonts have loaded, because its size may change. */
    fontsChanged() {
      clearTextCache();
      view.reset();
    },

    isBusy: interactions.isActive,
    isEmpty: () => !doc.nodes.length && !doc.edges.length,
    focus: () => svg.focus({ preventScroll: true }),
    containsPointer: ({ clientX, clientY }) =>
      stage.contains(document.elementFromPoint(clientX, clientY)),

    get tool() {
      return state.tool;
    },
    setTool(tool) {
      editor.close();
      setTool(tool);
    },

    addElement,
    addFreeConnector,

    /** Selected items. Change them with `updateSelected`. */
    selected: () => ({
      nodes: selectedIds().map((id) => doc.node(id)).filter(Boolean),
      edges: selectedIds().map((id) => doc.edge(id)).filter(Boolean),
    }),
    selectAll: () => select([...doc.nodes, ...doc.edges].map((item) => item.id)),

    /** Change every selected node or edge as one undo step. */
    updateSelected({ nodes: changeNode = () => {}, edges: changeEdge = () => {} }) {
      editor.close();
      for (const id of selectedIds()) {
        const node = doc.node(id);
        if (node) changeNode(node);
        else changeEdge(doc.edge(id));
      }
      doc.commit();
    },
    /** Make the selected arrows match a drawing tool, e.g. point left. */
    styleSelectedArrows(tool) {
      const { arrow, points } = CONNECTOR_TOOLS[tool];
      editor.close();
      for (const edge of selectedIds().map((id) => doc.edge(id)).filter(Boolean)) {
        edge.arrow = arrow;
        if (points) scene.pointEdge(edge, points);
      }
      doc.commit();
    },
    /** The drawing tool an arrow matches: "right", "left", "both" or "none". */
    arrowStyle(edge) {
      if (edge.arrow !== 'one') return edge.arrow;
      return scene.pointsForward(edge) ? 'right' : 'left';
    },
    removeSelected() {
      editor.close();
      doc.remove(selectedIds());
      doc.commit();
    },
    moveSelected(dx, dy) {
      for (const part of scene.movableParts(selectedIds())) {
        part.x += dx;
        part.y += dy;
      }
      doc.commit();
    },
    editSelectedLabel() {
      if (state.selection.size === 1) editor.open(selectedIds()[0]);
    },

    copy() {
      clipboard = copyItems();
      pasteCount = 0;
    },
    paste() {
      pasteCount += 1;
      pasteItems(structuredClone(clipboard), PASTE_OFFSET * pasteCount);
    },
    canPaste: () => Boolean(clipboard),
    duplicate: () => pasteItems(copyItems(), PASTE_OFFSET),

    undo() {
      editor.close();
      doc.undo();
    },
    redo() {
      editor.close();
      doc.redo();
    },
    canUndo: doc.canUndo,
    canRedo: doc.canRedo,

    /** Stop the current action, or go back to Select, or clear the selection. */
    escape() {
      if (interactions.cancel()) return;
      if (state.tool !== 'select') setTool('select');
      else select([]);
    },

    get zoom() {
      return view.camera.zoom;
    },
    zoomBy: (factor) => view.zoomTo(view.camera.zoom * factor),
    fit: view.fit,
  };
}
