import { CANVAS, colorOf } from '../colors.js';
import { wrapText } from '../text.js';

const LABEL = { size: 13, weight: 500, lineHeight: 17 };
const PADDING = 12;
const MIN = { w: 48, h: 40 };
const SIZES = { rectangle: { w: 160, h: 80 }, square: { w: 112, h: 112 } };

/** A plain box with a label, for anything without its own icon. */
export const boxElement = {
  kind: 'box',
  editOnAdd: true,
  tiles: [
    {
      id: 'rectangle', title: 'Rectangle', section: 'icons', options: { shape: 'rectangle' },
      art: '<rect x="3" y="12" width="42" height="24" rx="4"/>',
    },
    {
      id: 'square', title: 'Square', section: 'icons', options: { shape: 'square' },
      art: '<rect x="8" y="8" width="32" height="32" rx="4"/>',
    },
  ],

  create: ({ shape } = {}) => ({ label: '', color: 'slate', ...(SIZES[shape] ?? SIZES.rectangle) }),

  layout(node) {
    const maxWidth = Math.max(20, node.w - PADDING * 2);
    const { lines, width } = wrapText(node.label, { ...LABEL, maxWidth });
    const textHeight = lines.length * LABEL.lineHeight;
    // The box grows if its label doesn't fit.
    const body = { x: node.x, y: node.y, w: node.w, h: Math.max(node.h, textHeight + PADDING * 2) };
    return {
      body,
      label: {
        ...LABEL, lines, width, maxWidth,
        x: body.x + body.w / 2, y: body.y + (body.h - textHeight) / 2, align: 'middle', color: CANVAS.text,
      },
    };
  },

  markup(node, { body }) {
    const { ink, tint } = colorOf(node.color);
    return `<rect x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" rx="8" fill="${tint}" stroke="${ink}" stroke-width="1.5"/>`;
  },

  resize(node, size) {
    node.w = Math.max(MIN.w, size.w);
    node.h = Math.max(MIN.h, size.h);
  },
};
