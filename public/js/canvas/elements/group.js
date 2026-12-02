import { colorOf } from '../colors.js';
import { wrapText } from '../text.js';

const LABEL = { size: 13, weight: 600, lineHeight: 18 };
const MIN = { w: 120, h: 80 };

/** A labelled box, such as "Our network". Moving it moves what's inside. */
export const groupElement = {
  kind: 'group',
  tiles: [{ id: 'group', title: 'Group box', section: 'shapes', icon: 'group', shortcuts: ['G'] }],
  isContainer: true,

  create: () => ({ label: 'Group', color: 'indigo', w: 360, h: 240 }),

  layout(node) {
    const maxWidth = node.w - 28;
    const { lines, width } = wrapText(node.label, { ...LABEL, maxWidth });
    return {
      body: { x: node.x, y: node.y, w: node.w, h: node.h },
      label: {
        ...LABEL, lines, width, maxWidth,
        x: node.x + 14, y: node.y + 11, align: 'start', color: colorOf(node.color).ink,
      },
    };
  },

  markup(node, { body }) {
    const { ink, tint } = colorOf(node.color);
    return `<rect x="${body.x}" y="${body.y}" width="${body.w}" height="${body.h}" rx="14" fill="${tint}" fill-opacity="0.4" stroke="${ink}" stroke-opacity="0.45" stroke-dasharray="5 4"/>`;
  },

  resize(node, size) {
    node.w = Math.max(MIN.w, size.w);
    node.h = Math.max(MIN.h, size.h);
  },
};
