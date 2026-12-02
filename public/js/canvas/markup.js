import { elementType } from './elements/index.js';
import { textMarkup } from './text.js';

/** SVG for one item, including its label. Uses no styles from the app, so exports can reuse it. */
export function itemMarkup(node, layout, icons, { hideLabel = false } = {}) {
  const label = node.label && !hideLabel ? textMarkup(layout.label) : '';
  return elementType(node.kind).markup(node, layout, icons) + label;
}
