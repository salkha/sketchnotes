// Colours for items on the board. Never change an existing id, because saved
// boards refer to it.

export const COLORS = {
  slate: { name: 'Grey', ink: '#5b616e', tint: '#eceef2' },
  indigo: { name: 'Indigo', ink: '#5e6ad2', tint: '#e7e9fb' },
  teal: { name: 'Teal', ink: '#0e8599', tint: '#daf2f5' },
  green: { name: 'Green', ink: '#2b935c', tint: '#dcf3e6' },
  orange: { name: 'Orange', ink: '#cc6a0a', tint: '#feecd6' },
  red: { name: 'Red', ink: '#d9444a', tint: '#fde4e4' },
  leaf: { name: 'Leaf green', ink: '#5e8e3e', tint: '#e8f0e1' },
  blue: { name: 'Blue', ink: '#3574e3', tint: '#e3edfd' },
  navy: { name: 'Dark blue', ink: '#3152a0', tint: '#e1e7f5' },
  purple: { name: 'Purple', ink: '#7b4fd0', tint: '#efe8fb' },
  yellow: { name: 'Yellow', ink: '#d99a00', tint: '#fdf1d2' },
  pink: { name: 'Pink', ink: '#e0457b', tint: '#fde6ee' },
  charcoal: { name: 'Charcoal', ink: '#2f3036', tint: '#eaeaed' },
};

export const DEFAULT_COLOR = 'slate';

/** Colours the drawing needs whatever the item's own colour. */
export const CANVAS = {
  background: '#fcfcfc',
  card: '#ffffff',
  border: '#dfdfe3',
  text: '#1b1b1f',
  accent: '#5e6ad2',
};

export const colorOf = (id) => (Object.hasOwn(COLORS, id) ? COLORS[id] : COLORS[DEFAULT_COLOR]);
