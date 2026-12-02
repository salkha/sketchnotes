// Icons for buttons and menus, drawn as lines on a 16 x 16 grid.
// Icons for the drawing itself are in canvas/built-in-icons.js.

const SHAPES = {
  board: '<rect x="2" y="2.5" width="12" height="11" rx="2.5"/><path d="M5 10V8M8 10V6M11 10V7"/>',
  bold: '<path d="M5 3.5h3.5a2.25 2.25 0 0 1 0 4.5H5zM5 8h4.2a2.4 2.4 0 0 1 0 4.8H5z"/>',
  bullets: '<path d="M6.5 4.5h7M6.5 8h7M6.5 11.5h7M3 4.5h.01M3 8h.01M3 11.5h.01"/>',
  chevron: '<path d="M4.5 6.5L8 10l3.5-3.5"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>',
  compose: '<path d="M8 3H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V8M12.2 2.4a1 1 0 0 1 1.4 1.4L8.5 8.9 6.7 9.3l.4-1.8z"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="2"/><path d="M3.8 10.5A1.3 1.3 0 0 1 2.5 9.2V4.5a2 2 0 0 1 2-2h4.7a1.3 1.3 0 0 1 1.3 1.3"/>',
  dashed: '<path d="M1.5 8h3M6.5 8h3M11.5 8h3"/>',
  download: '<path d="M8 2.5v7M5 6.8l3 3 3-3M2.5 10.5v1a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-1"/>',
  edit: '<path d="M10.8 3.2a1.4 1.4 0 0 1 2 2L5.6 12.4 3 13l.6-2.6z"/>',
  elbow: '<path d="M2 12h4a2 2 0 0 0 2-2V6a2 2 0 0 1 2-2h4"/>',
  fit: '<path d="M2.5 6V4.5a2 2 0 0 1 2-2H6M10 2.5h1.5a2 2 0 0 1 2 2V6M13.5 10v1.5a2 2 0 0 1-2 2H10M6 13.5H4.5a2 2 0 0 1-2-2V10"/>',
  group: '<rect x="2" y="3" width="12" height="10" rx="2.5" stroke-dasharray="2.4 2"/>',
  heading: '<path d="M4 3.5v9M12 3.5v9M4 8h8"/>',
  italic: '<path d="M7 3.5h5M4 12.5h5M9.5 3.5l-3 9"/>',
  logout: '<path d="M6.5 13.5h-2a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h2M10.5 11l3-3-3-3M13.5 8H6"/>',
  left: '<path d="M13.5 8h-11M6.5 4.5L3 8l3.5 3.5"/>',
  line: '<path d="M2.5 8h11"/>',
  minus: '<path d="M3.5 8h9"/>',
  notes: '<rect x="2" y="2.5" width="12" height="11" rx="2.5"/><path d="M10 2.5v11"/>',
  numbers: '<path d="M7 4.5h6.5M7 8h6.5M7 11.5h6.5M2.8 3.6l1-.6v3M2.6 9.8c.3-.8 1.8-.7 1.7.2 0 .7-1.7 1.3-1.7 2h1.8"/>',
  both: '<path d="M3 8h10M10 5l3 3-3 3M6 5L3 8l3 3"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  redo: '<path d="M10.5 3l3 3-3 3M13.5 6H6a3.5 3.5 0 0 0 0 7h3.5"/>',
  right: '<path d="M2.5 8h11M9.5 4.5L13 8l-3.5 3.5"/>',
  save: '<path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h6.3L13 5.2v6.3a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 11.5z"/><path d="M5.5 3v2.5h4V3M5.5 13V9.5h5V13"/>',
  search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5l3 3"/>',
  select: '<path d="M3.5 2.8l9 4-3.9 1.4-1.5 4z"/>',
  text: '<path d="M3.5 5V3.5h9V5M8 3.5v9M6.3 12.5h3.4"/>',
  trash: '<path d="M2.5 4.5h11M6 4.5V3.3c0-.5.4-.8.8-.8h2.4c.4 0 .8.3.8.8v1.2M4 4.5l.6 7.6c.1.8.7 1.4 1.5 1.4h3.8c.8 0 1.4-.6 1.5-1.4l.6-7.6"/>',
  undo: '<path d="M5.5 3l-3 3 3 3M2.5 6H10a3.5 3.5 0 0 1 0 7H6.5"/>',
  upload: '<path d="M8 10V3M5 5.7l3-3 3 3M2.5 10.5v1a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-1"/>',
};

export function uiIcon(name) {
  if (!SHAPES[name]) throw new Error(`Unknown interface icon "${name}".`);
  const template = document.createElement('template');
  template.innerHTML = `<svg class="ui-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name]}</svg>`;
  return template.content.firstChild;
}
