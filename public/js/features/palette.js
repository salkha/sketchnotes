import { elementTiles } from '../canvas/elements/index.js';
import { CONNECTOR_TOOLS } from '../canvas/interactions.js';
import { h } from '../ui/dom.js';
import { reportErrors, toast } from '../ui/feedback.js';
import { iconPreview } from '../ui/icon-preview.js';
import { uiIcon } from '../ui/ui-icons.js';

const DRAG_DISTANCE = 5;

/** The left panel: tools, icons and shapes to click or drag onto the board. */
export function setupPalette({ canvas, commands, icons }) {
  const toolTiles = document.querySelector('#tool-tiles');
  const iconTiles = document.querySelector('#icon-tiles');
  const shapeTiles = document.querySelector('#shape-tiles');
  const customTiles = document.querySelector('#custom-tiles');
  const customEmpty = document.querySelector('#custom-empty');

  // --- Tools ---

  const toolButtons = new Map();
  const tools = [
    ['select', 'Select', 'select'],
    ['right', 'Left to right', 'right'],
    ['left', 'Right to left', 'left'],
    ['both', 'Two-way', 'both'],
    ['none', 'Line', 'line'],
  ];
  for (const [tool, label, icon] of tools) {
    const button = tile(label, uiIcon(icon), {
      add: () => commands.run(`tool.${tool}`),
      drop: CONNECTOR_TOOLS[tool] && ((position) => canvas.addFreeConnector(tool, position)),
    });
    toolButtons.set(tool, button);
    toolTiles.append(button);
  }
  const showTool = () => {
    for (const [tool, button] of toolButtons) {
      button.setAttribute('aria-pressed', String(tool === canvas.tool));
    }
  };
  canvas.on('tool', showTool);
  showTool();

  // --- Icons and shapes ---

  const iconTile = (icon) =>
    tile(icon.name, iconPreview(icon), {
      add: () => canvas.addElement('icon', { icon }),
      drop: (position) => canvas.addElement('icon', { icon }, position),
    });

  const elementTile = ({ kind, title, icon, art, color, options }) =>
    tile(title, art ? iconPreview({ art, color: color ?? 'slate' }) : uiIcon(icon), {
      add: () => canvas.addElement(kind, options),
      drop: (position) => canvas.addElement(kind, options, position),
    });
  const tiles = elementTiles();
  const builtIn = icons.builtIn();
  iconTiles.append(
    ...builtIn.filter((icon) => !icon.group).map(iconTile),
    ...tiles.filter((t) => t.section === 'icons').map(elementTile),
  );
  // Icons with a group come after the others, under the group's name.
  let group = null;
  for (const icon of builtIn.filter((each) => each.group)) {
    if (icon.group !== group) {
      group = icon.group;
      iconTiles.append(h('h3', { class: 'tile-group' }, group));
    }
    iconTiles.append(iconTile(icon));
  }
  shapeTiles.append(...tiles.filter((t) => t.section !== 'icons').map(elementTile));

  function renderCustomIcons() {
    const custom = icons.custom();
    customEmpty.hidden = custom.length > 0;
    customTiles.replaceChildren(
      ...custom.map((icon) => {
        const label = `Remove ${icon.name}`;
        const remove = h('button', {
          type: 'button', class: 'tile-remove', title: label, 'aria-label': label,
          onclick: () => removeIcon(icon),
        }, uiIcon('close'));
        return h('div', { class: 'tile-wrapper' }, iconTile(icon), remove);
      }),
    );
  }

  function removeIcon(icon) {
    return reportErrors(async () => {
      await icons.remove(icon.id);
      toast(`"${icon.name}" was removed from the panel. Boards that use it still show it.`, {
        action: { label: 'Undo', run: () => reportErrors(() => icons.restore(icon.id)) },
      });
    });
  }

  icons.on('change', renderCustomIcons);
  renderCustomIcons();

  commands.addMenuSource(() =>
    [...icons.builtIn(), ...icons.custom()].map((icon) => ({
      id: `icon.${icon.id}`,
      title: `Add ${icon.name}`,
      group: 'Icons',
      preview: () => iconPreview(icon),
      run: () => canvas.addElement('icon', { icon }),
    })),
  );

  // --- Tiles ---

  /** A button that can be clicked or dragged onto the board. */
  function tile(label, picture, { add, drop }) {
    const button = h('button', { type: 'button', class: 'tile', title: label }, picture, h('span', {}, label));
    let start = null;
    let ghost = null;
    let wasDragged = false;

    function endDrag() {
      ghost?.remove();
      ghost = null;
      start = null;
      document.body.classList.remove('is-dragging');
    }

    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      wasDragged = false;
      if (!drop) return;
      start = { x: event.clientX, y: event.clientY };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', (event) => {
      if (!start) return;
      if (!ghost) {
        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_DISTANCE) return;
        wasDragged = true;
        ghost = h('div', { class: 'drag-ghost', 'aria-hidden': 'true' }, picture.cloneNode(true));
        document.body.append(ghost);
        document.body.classList.add('is-dragging');
      }
      ghost.style.transform = `translate(${event.clientX}px, ${event.clientY}px) translate(-50%, -50%)`;
    });
    button.addEventListener('pointerup', (event) => {
      const isDrop = Boolean(ghost) && canvas.containsPointer(event);
      endDrag();
      if (!isDrop) return;
      canvas.focus();
      drop({ clientX: event.clientX, clientY: event.clientY });
    });
    button.addEventListener('pointercancel', endDrag);

    button.addEventListener('click', (event) => {
      // A click also fires after a drag. Keyboard clicks have a detail of 0.
      const isAfterDrag = wasDragged && event.detail > 0;
      wasDragged = false;
      if (isAfterDrag) return;
      // After a mouse click, send shortcuts such as Delete to the board.
      if (event.detail > 0) canvas.focus();
      add();
    });
    return button;
  }
}
