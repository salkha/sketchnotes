import { paintIcon } from '../canvas/built-in-icons.js';
import { h } from './dom.js';

/** A small picture of an icon: built-in, uploaded, or drawn with `art`. */
export function iconPreview(icon) {
  if (icon.image) {
    return h('img', { src: icon.image, alt: '', class: 'icon-preview', draggable: 'false' });
  }
  const template = document.createElement('template');
  template.innerHTML = `<svg class="icon-preview" viewBox="0 0 48 48" aria-hidden="true">${paintIcon(icon)}</svg>`;
  return template.content.firstChild;
}
