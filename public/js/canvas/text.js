// Text measuring, wrapping and SVG markup. SVG doesn't wrap text by itself.

export const FONT_FAMILY = "'Inter', 'Segoe UI', system-ui, sans-serif";

const CACHE_LIMIT = 1000;
const cache = new Map();
let measurer;

/** Forget measurements, e.g. after a font finishes loading. */
export const clearTextCache = () => cache.clear();

/** Split text into lines no wider than maxWidth. Returns { lines, width }. */
export function wrapText(text, { size, weight = 400, maxWidth = Infinity }) {
  const key = `${size}|${weight}|${maxWidth}|${text}`;
  const cached = cache.get(key);
  if (cached) return cached;

  measurer ??= document.createElement('canvas').getContext('2d');
  measurer.font = `${weight} ${size}px ${FONT_FAMILY}`;
  const widthOf = (value) => measurer.measureText(value).width;

  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (widthOf(longer) <= maxWidth) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      // Break words that are too long for one line.
      for (const character of word) {
        if (line && widthOf(line + character) > maxWidth) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line);
  }

  const result = { lines, width: Math.max(...lines.map(widthOf)) };
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, result);
  return result;
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeXml = (text) => String(text).replace(/[&<>"']/g, (character) => ENTITIES[character]);

/** Remove control characters, which aren't allowed in SVG. */
export const cleanLabel = (text) =>
  text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();

/**
 * SVG markup for a block of lines. `x` is the left edge, or the middle when
 * align is "middle". `y` is the top.
 */
export function textMarkup({ x, y, align, size, weight, lineHeight, lines, color, outline }) {
  const halo = outline
    ? ` stroke="${outline}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"`
    : '';
  const firstBaseline = y + lineHeight / 2 + size * 0.36;
  const rows = lines
    .map((line, i) => `<tspan x="${x}" y="${firstBaseline + i * lineHeight}">${escapeXml(line)}</tspan>`)
    .join('');
  return `<text font-family="${FONT_FAMILY}" font-size="${size}" font-weight="${weight}" text-anchor="${align}" fill="${color}"${halo}>${rows}</text>`;
}
