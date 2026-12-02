import { COLORS } from '../canvas/colors.js';
import { effectiveRoute } from '../canvas/connectors.js';
import { h, keepFocus } from '../ui/dom.js';
import { uiIcon } from '../ui/ui-icons.js';

/** The bar above the board with options for the selected items. */
export function setupSelectionBar({ canvas, commands, icons }) {
  const bar = document.querySelector('#selection-bar');
  bar.addEventListener('mousedown', keepFocus);

  const button = (icon, label, run, isPressed) =>
    h('button', {
      type: 'button',
      class: 'icon-button',
      title: label,
      'aria-label': label,
      'aria-pressed': isPressed === undefined ? undefined : String(isPressed),
      onclick: run,
    }, uiIcon(icon));
  const separator = () => h('span', { class: 'separator' });

  function colorButtons(items) {
    // Uploaded images keep their own colours.
    const colorable = items.filter((item) => !icons.get(item.icon)?.image);
    if (!colorable.length) return [];
    const setColor = (color) =>
      canvas.updateSelected({
        nodes: (node) => { node.color = color; },
        edges: (edge) => { edge.color = color; },
      });
    return Object.entries(COLORS).map(([id, { name, ink }]) =>
      h('button', {
        type: 'button',
        class: 'swatch',
        style: `--swatch: ${ink}`,
        title: name,
        'aria-label': name,
        'aria-pressed': String(colorable.every((item) => item.color === id)),
        onclick: () => setColor(id),
      }),
    );
  }

  function arrowButtons(edges) {
    const setEdges = (changes) =>
      canvas.updateSelected({ edges: (edge) => Object.assign(edge, changes) });
    const all = (check) => edges.every(check);
    const isDashed = all((edge) => edge.dashed);
    const isElbow = all((edge) => effectiveRoute(edge) === 'elbow');
    // The same commands as the left panel's arrow buttons.
    const style = (tool, icon, label) =>
      button(icon, label, () => commands.run(`tool.${tool}`), all((edge) => canvas.arrowStyle(edge) === tool));
    return [
      style('right', 'right', 'Left to right (A)'),
      style('left', 'left', 'Right to left (Shift+A)'),
      style('both', 'both', 'Two-way (B)'),
      style('none', 'line', 'Line (L)'),
      separator(),
      button('elbow', 'Right-angle bends', () => setEdges({ route: isElbow ? 'straight' : 'elbow' }), isElbow),
      button('dashed', 'Dashed', () => setEdges({ dashed: !isDashed }), isDashed),
      separator(),
    ];
  }

  function render() {
    const { nodes, edges } = canvas.selected();
    const items = [...nodes, ...edges];
    bar.hidden = !items.length;
    if (!items.length) return;
    const colors = colorButtons(items);
    const focused = bar.contains(document.activeElement)
      ? document.activeElement.getAttribute('aria-label')
      : null;
    bar.replaceChildren(
      ...(edges.length && !nodes.length ? arrowButtons(edges) : []),
      ...colors,
      ...(colors.length ? [separator()] : []),
      ...(items.length === 1
        ? [button('edit', 'Edit label (Enter)', () => commands.run('edit.label'))]
        : []),
      button('copy', 'Duplicate (Ctrl+D)', () => commands.run('edit.duplicate')),
      button('trash', 'Delete (Del)', () => commands.run('edit.delete')),
    );
    // The buttons were replaced, so return focus to the one being used.
    if (focused) bar.querySelector(`[aria-label="${focused}"]`)?.focus();
  }

  canvas.on('selection', render);
  render();
}
