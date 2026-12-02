import { elementType } from './elements/index.js';
import { clamp, contains, inflate, rectFromPoints } from './geometry.js';
import { snap } from './scene.js';

/**
 * Tools that draw an arrow or line. Any other tool selects and moves items.
 * With `points`, the arrow points that way whichever way it's dragged.
 */
export const CONNECTOR_TOOLS = {
  right: { arrow: 'one', points: 'right' },
  left: { arrow: 'one', points: 'left' },
  both: { arrow: 'both' },
  none: { arrow: 'none' },
};

// Dragging from an item's dots draws an arrow toward where it's dropped.
const DOT_TOOL = { arrow: 'one' };

const DRAG_DISTANCE = 4; // Smaller movements count as a click.
const EDGE_TOLERANCE = 8;
const HOVER_MARGIN = 28; // Keeps the dots visible as the pointer moves to them.
const HANDLES = '[data-corner], [data-end], [data-port]';

/**
 * Handles the mouse on the board. Each kind of drag is a gesture with optional
 * move, end and cancel functions.
 */
export function createInteractions({
  svg, doc, scene, view, state, editor, select, addText, onConnectorAdded,
}) {
  let gesture = null;
  let pendingFrom = null; // Where a click-to-connect arrow starts.
  let isSpaceDown = false;

  const px = () => 1 / view.camera.zoom;
  const snapped = (p, event) => (event.altKey ? p : { x: snap(p.x), y: snap(p.y) });

  // --- Gesture lifecycle ---

  function begin(event, handlers) {
    gesture = { ...handlers, pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    svg.setPointerCapture(event.pointerId);
  }

  function clearPreview() {
    Object.assign(state, { busy: false, target: null, draft: null, marquee: null });
    svg.classList.remove('is-panning');
    view.invalidate();
  }

  /** Cancel the current drag or half-drawn arrow. Returns whether there was one. */
  function cancel() {
    if (!gesture && !pendingFrom) return false;
    const cancelled = gesture;
    gesture = null;
    pendingFrom = null;
    if (cancelled) {
      cancelled.cancel?.();
      if (svg.hasPointerCapture(cancelled.pointerId)) svg.releasePointerCapture(cancelled.pointerId);
    }
    clearPreview();
    return true;
  }

  // --- Gestures ---

  function panning(event) {
    const start = { x: view.camera.x - event.clientX, y: view.camera.y - event.clientY };
    svg.classList.add('is-panning');
    return {
      move: (_, current) =>
        view.setCamera({ x: start.x + current.clientX, y: start.y + current.clientY }),
    };
  }

  function selectingArea(start, event) {
    const before = event.shiftKey ? [...state.selection] : [];
    select(before);
    return {
      move(p) {
        state.marquee = rectFromPoints(start, p);
        select([...before, ...scene.itemsIn(state.marquee)]);
      },
      cancel: () => select(before),
    };
  }

  function movingItems(id, start, event) {
    const wasSelected = state.selection.has(id);
    if (event.shiftKey) {
      const others = [...state.selection].filter((other) => other !== id);
      select(wasSelected ? others : [...others, id]);
      if (wasSelected) return {};
    } else if (!wasSelected) {
      select([id]);
    }

    const parts = scene
      .movableParts([...state.selection])
      .map((part) => ({ part, x: part.x, y: part.y }));
    // Snap the dragged item and move everything else by the same amount.
    const lead = parts.find(({ part }) => part.id === id) ?? parts[0];
    return {
      move(p, current) {
        if (!lead) return;
        const to = snapped({ x: lead.x + p.x - start.x, y: lead.y + p.y - start.y }, current);
        for (const { part, x, y } of parts) {
          part.x = x + to.x - lead.x;
          part.y = y + to.y - lead.y;
        }
      },
      end(_, current, moved) {
        if (moved) doc.commit();
        else if (wasSelected && !event.shiftKey) select([id]);
      },
      cancel: doc.rollback,
    };
  }

  function resizing(node, corner) {
    const start = { node: structuredClone(node), body: scene.rectOf(node) };
    const fromLeft = corner.includes('w');
    const fromTop = corner.includes('n');
    // The opposite corner stays in place.
    const fixed = {
      x: start.body.x + (fromLeft ? start.body.w : 0),
      y: start.body.y + (fromTop ? start.body.h : 0),
    };
    return {
      move(p, event) {
        const to = snapped(p, event);
        const size = {
          w: Math.max(1, fromLeft ? fixed.x - to.x : to.x - fixed.x),
          h: Math.max(1, fromTop ? fixed.y - to.y : to.y - fixed.y),
        };
        elementType(node.kind).resize(node, size, start);
        const body = scene.rectOf(node);
        node.x = fromLeft ? fixed.x - body.w : fixed.x;
        node.y = fromTop ? fixed.y - body.h : fixed.y;
      },
      end: () => doc.commit(),
      cancel: doc.rollback,
    };
  }

  function movingEnd(edge, end) {
    const otherEnd = () => edge[end === 'from' ? 'to' : 'from'];
    return {
      move(p) {
        const target = scene.dropTarget(p, otherEnd());
        state.target = target?.node ?? null;
        edge[end] = target?.node ? target : { x: p.x, y: p.y };
      },
      end(p, _, moved) {
        if (!moved) return;
        const target = scene.dropTarget(p, otherEnd());
        if (target) {
          edge[end] = target;
          doc.commit();
        } else {
          doc.rollback();
        }
      },
      cancel: doc.rollback,
    };
  }

  function connecting(from, tool, { allowClick }) {
    return {
      move: (p) => previewConnector(from, tool, p),
      end(p, _, moved) {
        if (moved) addConnector(from, tool, p);
        else if (allowClick) pendingFrom = from;
      },
    };
  }

  function previewConnector(from, tool, p) {
    const target = scene.dropTarget(p, from);
    state.target = target?.node ?? null;
    state.draft = {
      id: 'draft', from, to: target?.node ? target : { x: p.x, y: p.y },
      arrow: tool.arrow, route: 'auto', dashed: false, color: 'slate', label: '',
    };
    if (tool.points) scene.pointEdge(state.draft, tool.points);
  }

  function addConnector(from, tool, p) {
    const to = scene.dropTarget(p, from);
    const isTooShort = to && !to.node && !from.node && Math.hypot(to.x - from.x, to.y - from.y) < 16;
    const isStartGone = from.node && !doc.node(from.node); // E.g. after an undo.
    if (!to || isTooShort || isStartGone) return;
    const edge = doc.addEdge({ from, to, arrow: tool.arrow });
    if (tool.points) scene.pointEdge(edge, tool.points);
    doc.commit();
    select([edge.id]);
    if (CONNECTOR_TOOLS[state.tool]) onConnectorAdded();
  }

  /** Choose what a press on the board starts. */
  function gestureFor(event, p) {
    const tool = CONNECTOR_TOOLS[state.tool];
    if (tool) {
      const node = scene.nodeAt(p);
      const from = node ? { node: node.id } : { x: snap(p.x), y: snap(p.y) };
      return connecting(from, tool, { allowClick: true });
    }
    const handle = event.target.closest(HANDLES);
    if (handle) {
      const { corner, end, port } = handle.dataset;
      const [selected] = state.selection;
      if (port) return connecting({ node: port }, DOT_TOOL, { allowClick: false });
      if (corner) return resizing(doc.node(selected), corner);
      return movingEnd(doc.edge(selected), end);
    }
    const id = scene.hitTest(p, EDGE_TOLERANCE * px());
    return id ? movingItems(id, p, event) : selectingArea(p, event);
  }

  // --- Hovering ---

  function updateHover(p) {
    const tool = CONNECTOR_TOOLS[state.tool];
    if (tool) {
      if (pendingFrom) previewConnector(pendingFrom, tool, p);
      else state.target = scene.nodeAt(p)?.id ?? null;
      view.invalidate();
      return;
    }
    const id = scene.hitTest(p, EDGE_TOLERANCE * px());
    const node = id && doc.node(id);
    svg.dataset.over = node ? 'item' : id ? 'connector' : '';

    let hover = node && !scene.isContainer(node) ? id : null;
    const current = state.hover && doc.node(state.hover);
    if (!hover && current && contains(inflate(scene.rectOf(current), HOVER_MARGIN * px()), p)) {
      hover = state.hover;
    }
    if (hover !== state.hover) {
      state.hover = hover;
      view.invalidate();
    }
  }

  // --- Events ---

  svg.addEventListener('pointerdown', (event) => {
    if (gesture) return;
    editor.close();
    svg.focus({ preventScroll: true });
    const p = view.toBoard(event);
    // Drag with the middle button, or hold Ctrl (Strg) or Space and drag.
    const wantsPan = event.ctrlKey || event.metaKey || isSpaceDown;
    if (event.button === 1 || (event.button === 0 && wantsPan)) {
      begin(event, panning(event));
    } else if (event.button === 0 && pendingFrom) {
      const from = pendingFrom;
      pendingFrom = null;
      addConnector(from, CONNECTOR_TOOLS[state.tool], p);
      clearPreview();
    } else if (event.button === 0) {
      begin(event, gestureFor(event, p));
    }
  });

  svg.addEventListener('pointermove', (event) => {
    const p = view.toBoard(event);
    if (!gesture) {
      updateHover(p);
      return;
    }
    if (event.pointerId !== gesture.pointerId) return;
    const distance = Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y);
    if (!gesture.moved && distance < DRAG_DISTANCE) return;
    gesture.moved = true;
    state.busy = true;
    gesture.move?.(p, event);
    view.invalidate();
  });

  svg.addEventListener('pointerup', (event) => {
    if (event.pointerId !== gesture?.pointerId) return;
    const finished = gesture;
    gesture = null;
    finished.end?.(view.toBoard(event), event, finished.moved);
    clearPreview();
    updateHover(view.toBoard(event));
  });

  svg.addEventListener('pointercancel', cancel);
  svg.addEventListener('lostpointercapture', () => gesture && cancel());

  svg.addEventListener('pointerleave', () => {
    if (gesture || pendingFrom) return;
    state.hover = null;
    state.target = null;
    view.invalidate();
  });

  svg.addEventListener('dblclick', (event) => {
    // The event's target is always the SVG after a drag starts, so look it up.
    const isHandle = document.elementFromPoint(event.clientX, event.clientY)?.closest(HANDLES);
    if (CONNECTOR_TOOLS[state.tool] || isHandle) return;
    const p = view.toBoard(event);
    const id = scene.hitTest(p, EDGE_TOLERANCE * px());
    if (id) editor.open(id);
    else addText(event);
  });

  // Stop the browser's own scrolling when the middle button is pressed.
  svg.addEventListener('mousedown', (event) => {
    if (event.button === 1) event.preventDefault();
  });

  svg.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
      if (event.ctrlKey || event.metaKey) {
        const box = svg.getBoundingClientRect();
        const anchor = { x: event.clientX - box.left, y: event.clientY - box.top };
        const amount = clamp(event.deltaY * unit, -40, 40);
        view.zoomTo(view.camera.zoom * Math.exp(-amount * 0.005), anchor);
        return;
      }
      // Shift and the mouse wheel scrolls sideways.
      const sideways = event.shiftKey && !event.deltaX;
      const dx = (sideways ? event.deltaY : event.deltaX) * unit;
      const dy = (sideways ? 0 : event.deltaY) * unit;
      view.setCamera({ x: view.camera.x - dx, y: view.camera.y - dy });
    },
    { passive: false },
  );

  function setSpace(isDown) {
    isSpaceDown = isDown;
    svg.classList.toggle('can-pan', isDown);
  }
  // Show a hand while Ctrl is held, because dragging then moves the board.
  const showPanCursor = (event) => {
    if (event.key !== 'Control' && event.key !== 'Meta') return;
    svg.classList.toggle('can-pan', event.type === 'keydown' || isSpaceDown);
  };
  window.addEventListener('keydown', showPanCursor);
  window.addEventListener('keyup', showPanCursor);
  window.addEventListener('blur', () => setSpace(false));
  svg.addEventListener('keydown', (event) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    setSpace(true);
  });
  svg.addEventListener('keyup', (event) => {
    if (event.key === ' ') setSpace(false);
    // Only outline the board when it was reached with Tab, not after every click.
    if (event.key === 'Tab') svg.classList.add('show-focus');
  });
  svg.addEventListener('blur', () => {
    setSpace(false);
    svg.classList.remove('show-focus');
  });

  return { cancel, isActive: () => Boolean(gesture) };
}
