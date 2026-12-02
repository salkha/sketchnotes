// Small geometry helpers. Rectangles are { x, y, w, h }.

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const inflate = (r, by) => ({ x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 });

export const contains = (r, p) =>
  p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

export const containsRect = (outer, inner) =>
  contains(outer, inner) && contains(outer, { x: inner.x + inner.w, y: inner.y + inner.h });

export const overlaps = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export const centerOf = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

export function rectFromPoints(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function union(rects) {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  return { x, y, w: right - x, h: bottom - y };
}

/** How far along a ray it leaves the rectangle, or 0 if it never touches it. */
export function rayExit(r, origin, dir) {
  let near = -Infinity;
  let far = Infinity;
  for (const [start, size, from, step] of [
    [r.x, r.w, origin.x, dir.x],
    [r.y, r.h, origin.y, dir.y],
  ]) {
    if (Math.abs(step) < 1e-9) {
      if (from < start || from > start + size) return 0;
      continue;
    }
    const a = (start - from) / step;
    const b = (start + size - from) / step;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far && far > 0 ? far : 0;
}

export function distanceToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
