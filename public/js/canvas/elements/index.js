import { boxElement } from './box.js';
import { groupElement } from './group.js';
import { iconElement } from './icon.js';
import { textElement } from './text.js';

/**
 * The kinds of item that can be placed on the board. To add a new one, create
 * a file like the ones imported here and add it to ELEMENT_TYPES.
 *
 * @typedef {object} ElementType
 * @property {string} kind  Saved in every item. Never change it later.
 * @property {Tile[]} [tiles]  Buttons in the left panel that add this item.
 * @property {boolean} [isContainer]  Sits behind other items and moves what's inside it.
 * @property {boolean} [editOnAdd]  Start editing the label after adding it.
 * @property {boolean} [removeWhenEmpty]  Remove the item if its label is empty.
 * @property {(options?: object) => object} create  Starting fields, without id
 *   or position. Must also work without options: its numbers are the defaults
 *   used to repair damaged boards.
 * @property {(node: object) => {body: object, label: object}} layout
 *   `body` is the item's rectangle. `label` says where and how its text is drawn.
 * @property {(node: object, layout: object, icons: object) => string} markup
 *   SVG for everything except the label. Uses attributes instead of CSS
 *   classes, so it also works outside the app (e.g. in an image export).
 * @property {(node: object, size: object, start: object) => void} resize
 *   Apply a new { w, h }. `start` is { node, body } from before resizing.
 *
 * @typedef {object} Tile
 * @property {string} id  Also used for its command: "add.<id>".
 * @property {string} title  Name in the left panel.
 * @property {'icons' | 'shapes'} section  Where in the left panel it appears.
 * @property {string} [icon]  A name from ui/ui-icons.js.
 * @property {string} [art]  Or a picture on a 48 x 48 grid, as in built-in-icons.js.
 * @property {object} [options]  Passed to `create`.
 * @property {string[]} [shortcuts]
 */

/** @type {ElementType[]} */
const ELEMENT_TYPES = [iconElement, boxElement, textElement, groupElement];

const byKind = new Map(ELEMENT_TYPES.map((type) => [type.kind, type]));

/** @returns {ElementType} */
export function elementType(kind) {
  const type = byKind.get(kind);
  if (!type) throw new Error(`Unknown item type "${kind}".`);
  return type;
}

export const isKnownKind = (kind) => byKind.has(kind);

/** Every left panel button that adds an item, with the kind it adds. */
export const elementTiles = () =>
  ELEMENT_TYPES.flatMap((type) => (type.tiles ?? []).map((tile) => ({ kind: type.kind, options: {}, ...tile })));
