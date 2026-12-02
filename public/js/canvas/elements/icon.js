import { paintIcon } from '../built-in-icons.js';
import { CANVAS, colorOf } from '../colors.js';
import { clamp } from '../geometry.js';
import { escapeXml, wrapText } from '../text.js';

const LABEL = { size: 13, weight: 500, lineHeight: 17 };
const PADDING = 10;
const ICON_GAP = 8;
const MIN = { w: 96, h: 80 };

/** A white card with an icon and a label. */
export const iconElement = {
  kind: 'icon',

  // The default height fits a two-line label, so cards in a row stay aligned.
  create: ({ icon } = {}) => ({
    icon: icon?.id ?? '', label: icon?.name ?? '', color: icon?.color ?? 'slate', w: 128, h: 104,
  }),

  layout(node) {
    const iconSize = clamp(Math.min(node.w * 0.32, node.h * 0.42), 32, 240);
    const maxWidth = node.w - PADDING * 2;
    const { lines, width } = wrapText(node.label, { ...LABEL, maxWidth });
    const labelHeight = node.label ? lines.length * LABEL.lineHeight : 0;
    const contentHeight = iconSize + (node.label ? ICON_GAP + labelHeight : 0);
    const body = { x: node.x, y: node.y, w: node.w, h: Math.max(node.h, contentHeight + PADDING * 2) };
    const top = body.y + (body.h - contentHeight) / 2;
    return {
      body,
      icon: { x: body.x + (body.w - iconSize) / 2, y: top, size: iconSize },
      label: {
        ...LABEL, lines, width, maxWidth,
        x: body.x + body.w / 2, y: top + iconSize + ICON_GAP, align: 'middle', color: CANVAS.text,
      },
    };
  },

  markup(node, { body, icon: place }, icons) {
    const card = (dy, attributes) =>
      `<rect x="${body.x}" y="${body.y + dy}" width="${body.w}" height="${body.h}" rx="10" ${attributes}/>`;
    const shadow = card(2, 'fill="#000" fill-opacity="0.045"') + card(1, 'fill="#000" fill-opacity="0.03"');
    const face = card(0, `fill="${CANVAS.card}" stroke="${CANVAS.border}"`);
    return shadow + face + iconMarkup(icons.get(node.icon), node.color, place);
  },

  resize(node, size) {
    node.w = Math.max(MIN.w, size.w);
    node.h = Math.max(MIN.h, size.h);
  },
};

function iconMarkup(icon, color, { x, y, size }) {
  if (icon?.image) {
    return `<image href="${escapeXml(icon.image)}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  // Shown if the icon is missing, e.g. in a board from another database.
  const missing = `<rect x="6" y="6" width="36" height="36" rx="8" fill="none" stroke="${colorOf(color).ink}" stroke-width="2" stroke-dasharray="5 4"/>`;
  const art = icon ? paintIcon(icon, color) : missing;
  return `<g transform="translate(${x} ${y}) scale(${size / 48})">${art}</g>`;
}
