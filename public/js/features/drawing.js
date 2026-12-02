import { elementTiles } from '../canvas/elements/index.js';
import { CONNECTOR_TOOLS } from '../canvas/interactions.js';
import { GRID } from '../canvas/scene.js';
import { h, keepFocus } from '../ui/dom.js';
import { iconPreview } from '../ui/icon-preview.js';
import { uiIcon } from '../ui/ui-icons.js';

const ZOOM_STEP = 1.25;

/** Drawing commands, keyboard shortcuts, zoom buttons and the empty board hint. */
export function setupDrawing({ canvas, commands, session }) {
  const hasSelection = () => {
    const { nodes, edges } = canvas.selected();
    return nodes.length + edges.length > 0;
  };

  // None of these run while something is being dragged.
  const add = (command) =>
    commands.register({
      group: 'Drawing',
      ...command,
      isEnabled: () => !canvas.isBusy() && (command.isEnabled?.() ?? true),
    });

  for (const [tool, title, shortcut, icon] of [
    ['select', 'Select', 'V', 'select'],
    ['right', 'Arrow left to right', 'A', 'right'],
    ['left', 'Arrow right to left', 'Shift+A', 'left'],
    ['both', 'Two-way arrow', 'B', 'both'],
    ['none', 'Line', 'L', 'line'],
  ]) {
    const isConnector = Boolean(CONNECTOR_TOOLS[tool]);
    add({
      id: `tool.${tool}`,
      title,
      group: 'Tools',
      icon,
      shortcuts: [shortcut],
      isActive: () => canvas.tool === tool,
      run() {
        // With arrows selected, change them instead of drawing a new one.
        if (isConnector && canvas.selected().edges.length) canvas.styleSelectedArrows(tool);
        else canvas.setTool(tool);
      },
    });
  }

  for (const tile of elementTiles()) {
    add({
      id: `add.${tile.id}`,
      title: `Add ${tile.title.toLowerCase()}`,
      icon: tile.icon,
      preview: tile.art ? () => iconPreview({ art: tile.art, color: tile.color ?? 'slate' }) : undefined,
      shortcuts: tile.shortcuts,
      run: () => canvas.addElement(tile.kind, tile.options),
    });
  }

  add({
    id: 'edit.undo', title: 'Undo', icon: 'undo', shortcuts: ['Mod+Z'],
    toolbar: { order: 10 }, isEnabled: canvas.canUndo, run: canvas.undo,
  });
  add({
    id: 'edit.redo', title: 'Redo', icon: 'redo', shortcuts: ['Mod+Y', 'Mod+Shift+Z'],
    toolbar: { order: 11 }, isEnabled: canvas.canRedo, run: canvas.redo,
  });
  add({
    id: 'edit.label', title: 'Edit label', icon: 'edit', shortcuts: ['Enter', 'F2'],
    isEnabled: () => {
      const { nodes, edges } = canvas.selected();
      return nodes.length + edges.length === 1;
    },
    run: canvas.editSelectedLabel,
  });
  add({
    id: 'edit.copy', title: 'Copy', icon: 'copy', shortcuts: ['Mod+C'],
    isEnabled: hasSelection, run: canvas.copy,
  });
  add({
    id: 'edit.paste', title: 'Paste', icon: 'copy', shortcuts: ['Mod+V'],
    isEnabled: canvas.canPaste, run: canvas.paste,
  });
  add({
    id: 'edit.duplicate', title: 'Duplicate', icon: 'copy', shortcuts: ['Mod+D'],
    isEnabled: hasSelection, run: canvas.duplicate,
  });
  add({
    id: 'edit.delete', title: 'Delete selected items', icon: 'trash', shortcuts: ['Delete', 'Backspace'],
    isEnabled: hasSelection, run: canvas.removeSelected,
  });
  add({
    id: 'edit.selectAll', title: 'Select all', icon: 'select', shortcuts: ['Mod+A'],
    isEnabled: () => !canvas.isEmpty(), run: canvas.selectAll,
  });
  // Registered directly because Escape also has to work during a drag.
  commands.register({
    id: 'edit.escape', title: 'Cancel', hidden: true, shortcuts: ['Escape'], run: canvas.escape,
  });

  for (const [key, x, y] of [
    ['ArrowLeft', -1, 0],
    ['ArrowRight', 1, 0],
    ['ArrowUp', 0, -1],
    ['ArrowDown', 0, 1],
  ]) {
    for (const [prefix, distance] of [['', GRID], ['Shift+', 1]]) {
      add({
        id: `move.${prefix}${key}`,
        title: 'Move selected items',
        hidden: true,
        shortcuts: [prefix + key],
        isEnabled: hasSelection,
        run: () => canvas.moveSelected(x * distance, y * distance),
      });
    }
  }

  add({ id: 'view.zoomOut', title: 'Zoom out', group: 'View', icon: 'minus', run: () => canvas.zoomBy(1 / ZOOM_STEP) });
  add({ id: 'view.zoomIn', title: 'Zoom in', group: 'View', icon: 'plus', run: () => canvas.zoomBy(ZOOM_STEP) });
  add({ id: 'view.fit', title: 'Show whole board', group: 'View', icon: 'fit', shortcuts: ['Shift+F'], run: canvas.fit });

  // --- Zoom buttons ---

  const level = h('span', { class: 'zoom-level' });
  const zoomButton = (id, icon, label) =>
    h('button', { type: 'button', class: 'icon-button', title: label, 'aria-label': label, onclick: () => commands.run(id) }, uiIcon(icon));
  document.querySelector('#zoom').append(
    zoomButton('view.zoomOut', 'minus', 'Zoom out'),
    level,
    zoomButton('view.zoomIn', 'plus', 'Zoom in'),
    zoomButton('view.fit', 'fit', 'Show whole board (Shift+F)'),
  );
  document.querySelector('#zoom').addEventListener('mousedown', keepFocus);
  canvas.on('zoom', () => {
    level.textContent = `${Math.round(canvas.zoom * 100)}%`;
  });

  // --- Hints ---

  const emptyHint = document.querySelector('#empty-hint');
  const toolHint = document.querySelector('#tool-hint');
  const toolHintText = document.querySelector('#tool-hint-text');
  const TOOL_HINTS = {
    right: 'Drag between two items, or click each one. The arrow will point right.',
    left: 'Drag between two items, or click each one. The arrow will point left.',
  };
  const refresh = () => {
    emptyHint.hidden = !canvas.isEmpty() || canvas.tool !== 'select';
    toolHint.hidden = canvas.tool === 'select';
    toolHintText.textContent = TOOL_HINTS[canvas.tool] ?? 'Drag from one item to another, or click each one.';
    commands.refresh();
  };
  for (const event of ['change', 'selection', 'tool']) canvas.on(event, refresh);
  session.on('opened', refresh);
}
