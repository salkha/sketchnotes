import { CANVAS, colorOf } from '../colors.js';
import { clamp } from '../geometry.js';
import { wrapText } from '../text.js';

const PADDING = 4;
const MAX_CHARACTERS_WIDE = 32;

/** Free text. Resizing it changes the font size. */
export const textElement = {
  kind: 'text',
  tiles: [{ id: 'text', title: 'Text', section: 'shapes', icon: 'text', shortcuts: ['T'] }],
  editOnAdd: true,
  removeWhenEmpty: true,

  create: () => ({ color: 'slate', fontSize: 18 }),

  layout(node) {
    const size = node.fontSize;
    const style = { size, weight: 500, lineHeight: Math.round(size * 1.35) };
    const maxWidth = size * MAX_CHARACTERS_WIDE;
    const { lines, width } = wrapText(node.label, { ...style, maxWidth });
    return {
      body: {
        x: node.x,
        y: node.y,
        w: Math.max(width, size * 2) + PADDING * 2,
        h: lines.length * style.lineHeight + PADDING * 2,
      },
      label: {
        ...style, lines, width, maxWidth,
        x: node.x + PADDING, y: node.y + PADDING, align: 'start',
        color: node.color === 'slate' ? CANVAS.text : colorOf(node.color).ink,
      },
    };
  },

  // Invisible, but it keeps the whole text area selectable in other SVG viewers.
  markup: (node, { body }) =>
    `<rect x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" fill="none"/>`,

  resize(node, size, start) {
    node.fontSize = Math.round(clamp((start.node.fontSize * size.h) / start.body.h, 12, 96));
  },
};
