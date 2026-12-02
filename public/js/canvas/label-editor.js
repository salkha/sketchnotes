import { elementType } from './elements/index.js';
import { cleanLabel, FONT_FAMILY, wrapText } from './text.js';

const PADDING = { x: 6, y: 3 };
const MIN_WIDTH = 72;

/** Edits a label in place, using a text box laid over the drawing. */
export function createLabelEditor({ stage, svg, doc, scene, view, state, onClose }) {
  let input = null;

  const findItem = (id) => doc.node(id) ?? doc.edge(id);

  function labelLayout(id) {
    const node = doc.node(id);
    if (node) return scene.layout(node).label;
    const edge = doc.edge(id);
    return edge && scene.connector(edge)?.label;
  }

  /** Size the text box to its text and place it over the label. */
  function place() {
    if (!input) return;
    const label = labelLayout(state.editing);
    if (!label) return;
    const { x, y, zoom } = view.camera;
    const { lines, width: textWidth } = wrapText(input.value, label);
    const width = Math.min(Math.max(textWidth + 24, MIN_WIDTH), label.maxWidth + PADDING.x * 2);
    const left = label.align === 'middle' ? label.x - width / 2 : label.x - PADDING.x;
    const top = label.y - PADDING.y;
    Object.assign(input.style, {
      width: `${width}px`,
      height: `${lines.length * label.lineHeight + PADDING.y * 2}px`,
      padding: `${PADDING.y}px ${PADDING.x}px`,
      font: `${label.weight} ${label.size}px/${label.lineHeight}px ${FONT_FAMILY}`,
      textAlign: label.align === 'middle' ? 'center' : 'left',
      transform: `translate(${x + left * zoom}px, ${y + top * zoom}px) scale(${zoom})`,
    });
  }

  function open(id) {
    close();
    if (!labelLayout(id)) return;
    state.editing = id;
    input = document.createElement('textarea');
    input.className = 'label-editor';
    input.value = findItem(id).label;
    input.setAttribute('aria-label', 'Label');
    input.addEventListener('input', place);
    input.addEventListener('blur', () => close());
    input.addEventListener('keydown', (event) => {
      if (event.isComposing) return;
      const isDone = event.key === 'Enter' && !event.shiftKey;
      if (!isDone && event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close({ save: isDone });
      svg.focus({ preventScroll: true });
    });
    stage.append(input);
    place();
    input.focus({ preventScroll: true });
    input.select();
    view.invalidate();
  }

  function close({ save = true } = {}) {
    if (!input) return;
    const closing = input;
    const id = state.editing;
    // Clear these first: removing the text box triggers its blur event.
    input = null;
    state.editing = null;
    closing.remove();

    const item = findItem(id);
    if (item) {
      if (save) item.label = cleanLabel(closing.value);
      if (!item.label && item.kind && elementType(item.kind).removeWhenEmpty) doc.remove([id]);
      doc.commit();
    }
    onClose();
  }

  return { open, close, place };
}
