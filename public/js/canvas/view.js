import { CANVAS } from './colors.js';
import { connectorMarkup, roundedPath } from './connectors.js';
import { clamp, inflate } from './geometry.js';
import { itemMarkup } from './markup.js';

const SVG = 'http://www.w3.org/2000/svg';
const ZOOM = { min: 0.2, max: 3 };
const GRID_SPACING = 24;
const FIT_MARGIN = 72;
const PORT_DISTANCE = 14;

/** Draws the board and controls its position and zoom. */
export function createView({ stage, svg, doc, scene, state, icons, onCamera }) {
  const camera = { x: 0, y: 0, zoom: 1 };
  const layers = {};
  const viewport = svg.appendChild(document.createElementNS(SVG, 'g'));
  for (const name of ['boxes', 'connectors', 'items', 'overlay']) {
    layers[name] = viewport.appendChild(document.createElementNS(SVG, 'g'));
  }

  // --- Drawing ---

  const drawn = new Map(); // Node id -> { element, signature }
  let drawnOrder = '';
  let frame = 0;

  /** Redraw before the next frame. Safe to call often. */
  function invalidate() {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }

  /** Forget what's drawn, e.g. after icons or fonts change. */
  function reset() {
    for (const { element } of drawn.values()) element.remove();
    drawn.clear();
    drawnOrder = '';
    invalidate();
  }

  function draw() {
    viewport.setAttribute('transform', `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`);
    drawNodes();
    layers.connectors.innerHTML = doc.edges
      .map((edge) => {
        const geometry = scene.connector(edge);
        return geometry ? connectorMarkup(edge, geometry, { hideLabel: edge.id === state.editing }) : '';
      })
      .join('');
    layers.overlay.innerHTML = overlayMarkup();
  }

  function drawNodes() {
    const nodes = scene.drawOrder();
    const current = new Set(nodes.map((node) => node.id));
    for (const [id, { element }] of drawn) {
      if (current.has(id)) continue;
      element.remove();
      drawn.delete(id);
    }
    for (const node of nodes) {
      if (!drawn.has(node.id)) {
        drawn.set(node.id, { element: document.createElementNS(SVG, 'g'), signature: '' });
      }
      const entry = drawn.get(node.id);
      // Nodes are drawn at 0,0 and then moved, so dragging doesn't redraw them.
      entry.element.setAttribute('transform', `translate(${node.x} ${node.y})`);
      const isEditing = node.id === state.editing;
      const signature = JSON.stringify({ ...node, x: 0, y: 0, isEditing });
      if (entry.signature === signature) continue;
      entry.signature = signature;
      entry.element.innerHTML = nodeMarkup({ ...node, x: 0, y: 0 }, isEditing);
    }
    const order = nodes.map((node) => node.id).join();
    if (order === drawnOrder) return;
    drawnOrder = order;
    for (const node of nodes) {
      const layer = scene.isContainer(node) ? layers.boxes : layers.items;
      layer.append(drawn.get(node.id).element);
    }
  }

  function nodeMarkup(node, hideLabel) {
    return itemMarkup(node, scene.layout(node), icons, { hideLabel });
  }

  // Selection outlines, handles and previews. Sizes are divided by the zoom
  // level so they always look the same size on screen.
  function overlayMarkup() {
    const px = 1 / camera.zoom;
    const { accent } = CANVAS;
    const outline = (node, by, width) => {
      const r = inflate(scene.rectOf(node), by * px);
      return `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${10 + by * px}" fill="none" stroke="${accent}" stroke-width="${width * px}"/>`;
    };
    const dot = (p, radius, attributes, className) =>
      `<g class="${className}" ${attributes}><circle cx="${p.x}" cy="${p.y}" r="${11 * px}" fill="transparent"/><circle class="dot" cx="${p.x}" cy="${p.y}" r="${radius * px}" fill="#fff" stroke="${accent}" stroke-width="${1.5 * px}"/></g>`;

    let markup = '';
    for (const id of state.selection) {
      const node = doc.node(id);
      const edge = doc.edge(id);
      if (node) markup += outline(node, 0, 1.75);
      const geometry = edge && scene.connector(edge);
      if (geometry) {
        markup += `<path d="${roundedPath(geometry.points)}" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="${8 * px}" stroke-linecap="round"/>`;
      }
    }

    const target = state.target && doc.node(state.target);
    if (target) markup += outline(target, 4, 2);

    const draft = state.draft && scene.connector(state.draft);
    if (draft) markup += connectorMarkup(state.draft, draft, { color: accent });

    const onlyId = state.selection.size === 1 ? [...state.selection][0] : null;
    const isIdle = !state.busy && !state.editing && state.tool === 'select';
    const selectedNode = isIdle && onlyId && doc.node(onlyId);
    if (selectedNode) {
      const r = scene.rectOf(selectedNode);
      for (const [corner, x, y] of [
        ['nw', r.x, r.y],
        ['ne', r.x + r.w, r.y],
        ['sw', r.x, r.y + r.h],
        ['se', r.x + r.w, r.y + r.h],
      ]) {
        markup += dot({ x, y }, 4, `data-corner="${corner}"`, `handle ${corner}`);
      }
    }

    const canEditEnds = state.tool === 'select' && !state.editing;
    const selectedEdge = canEditEnds && onlyId && doc.edge(onlyId);
    const geometry = selectedEdge && scene.connector(selectedEdge);
    if (geometry) {
      markup += dot(geometry.points[0], 4.5, 'data-end="from"', 'handle end');
      markup += dot(geometry.points.at(-1), 4.5, 'data-end="to"', 'handle end');
    }

    const portNode = isIdle && ((state.hover && doc.node(state.hover)) || selectedNode);
    if (portNode) {
      for (const point of portsOf(portNode, px)) {
        markup += dot(point, 4.5, `data-port="${portNode.id}"`, 'port');
      }
    }

    if (state.marquee) {
      const m = state.marquee;
      markup += `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="${3 * px}" fill="${accent}" fill-opacity="0.07" stroke="${accent}" stroke-opacity="0.6" stroke-width="${px}"/>`;
    }
    return markup;
  }

  /** The four dots around an item, for drawing arrows from it. */
  function portsOf(node, px) {
    const r = inflate(scene.rectOf(node), PORT_DISTANCE * px);
    const [middleX, middleY] = [r.x + r.w / 2, r.y + r.h / 2];
    return [
      { x: middleX, y: r.y },
      { x: r.x + r.w, y: middleY },
      { x: middleX, y: r.y + r.h },
      { x: r.x, y: middleY },
    ];
  }

  // --- Position and zoom ---

  function setCamera(changes) {
    Object.assign(camera, changes);
    const spacing = GRID_SPACING * camera.zoom * (camera.zoom < 0.5 ? 2 : 1);
    stage.style.setProperty('--grid-size', `${spacing}px`);
    stage.style.setProperty('--grid-x', `${camera.x - spacing / 2}px`);
    stage.style.setProperty('--grid-y', `${camera.y - spacing / 2}px`);
    invalidate();
    onCamera(camera);
  }

  const size = () => ({ w: stage.clientWidth, h: stage.clientHeight });

  /** Change the zoom, keeping one point on the screen in place. */
  function zoomTo(zoom, anchor = { x: size().w / 2, y: size().h / 2 }) {
    const next = clamp(zoom, ZOOM.min, ZOOM.max);
    const scale = next / camera.zoom;
    setCamera({
      zoom: next,
      x: anchor.x - (anchor.x - camera.x) * scale,
      y: anchor.y - (anchor.y - camera.y) * scale,
    });
  }

  /** Show the whole drawing without zooming in past 100%. */
  function fit() {
    const { w, h } = size();
    const area = scene.bounds();
    if (!area) {
      setCamera({ x: 0, y: 0, zoom: 1 });
      return;
    }
    const scale = Math.min((w - FIT_MARGIN * 2) / (area.w || 1), (h - FIT_MARGIN * 2) / (area.h || 1));
    const zoom = clamp(scale, ZOOM.min, 1);
    setCamera({
      zoom,
      x: w / 2 - (area.x + area.w / 2) * zoom,
      y: h / 2 - (area.y + area.h / 2) * zoom,
    });
  }

  /** Convert a position on the screen to a position on the board. */
  function toBoard({ clientX, clientY }) {
    const box = svg.getBoundingClientRect();
    return {
      x: (clientX - box.left - camera.x) / camera.zoom,
      y: (clientY - box.top - camera.y) / camera.zoom,
    };
  }

  /** The part of the board that's on screen. */
  function visibleArea() {
    const { w, h } = size();
    return {
      x: -camera.x / camera.zoom,
      y: -camera.y / camera.zoom,
      w: w / camera.zoom,
      h: h / camera.zoom,
    };
  }

  return { camera, invalidate, reset, setCamera, zoomTo, fit, toBoard, visibleArea };
}
