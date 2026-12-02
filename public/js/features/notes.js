import { clamp } from '../canvas/geometry.js';
import { h, keepFocus } from '../ui/dom.js';
import { toast } from '../ui/feedback.js';
import { cleanNotesHtml } from '../ui/notes-html.js';
import { uiIcon } from '../ui/ui-icons.js';

const WIDTH = { min: 260, max: 640, step: 24 };

const currentBlock = () => document.queryCommandValue('formatBlock').toLowerCase();

const FORMATS = [
  {
    icon: 'heading', label: 'Heading',
    apply: () => document.execCommand('formatBlock', false, currentBlock() === 'h2' ? 'p' : 'h2'),
    isActive: () => currentBlock() === 'h2',
  },
  ...[
    ['bold', 'Bold (Ctrl+B)', 'bold'],
    ['italic', 'Italic (Ctrl+I)', 'italic'],
    ['bullets', 'Bulleted list', 'insertUnorderedList'],
    ['numbers', 'Numbered list', 'insertOrderedList'],
  ].map(([icon, label, command]) => ({
    icon, label,
    apply: () => document.execCommand(command),
    isActive: () => document.queryCommandState(command),
  })),
];

/** The notes panel on the right. */
export function setupNotes({ commands, session }) {
  const workspace = document.querySelector('#workspace');
  const panel = document.querySelector('#notes');
  const toolbar = document.querySelector('#notes-toolbar');
  const body = document.querySelector('#notes-body');
  const splitter = document.querySelector('#splitter');
  let editor = null;

  // --- Editor ---

  const updatePlaceholder = () => {
    const isEmpty = !editor.textContent.trim() && !editor.querySelector('li, h2, h3');
    editor.classList.toggle('is-empty', isEmpty);
  };

  function onPaste(event) {
    event.preventDefault();
    const html = event.clipboardData.getData('text/html');
    const text = event.clipboardData.getData('text/plain');
    const cleaned = html && cleanNotesHtml(html);
    if (cleaned) document.execCommand('insertHTML', false, cleaned);
    else if (text) document.execCommand('insertText', false, text);
    else if (event.clipboardData.files.length) toast("Notes can't include images yet. Paste text instead.");
  }

  function onClick(event) {
    const link = event.target.closest('a[href]');
    if (!link) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) window.open(link.href, '_blank', 'noopener');
  }

  /** Each board gets a new editor, so undo can't bring back another board's notes. */
  function openEditor(html) {
    editor = h('div', {
      class: 'notes-editor',
      contenteditable: 'true',
      role: 'textbox',
      'aria-multiline': 'true',
      'aria-label': 'Notes',
      'data-placeholder': 'Write notes about this board…',
      oninput: () => {
        updatePlaceholder();
        session.update({ notes: editor.innerHTML });
      },
      onpaste: onPaste,
      onclick: onClick,
      // Dropped content skips the cleaning done when pasting.
      ondrop: (event) => event.preventDefault(),
    });
    editor.innerHTML = cleanNotesHtml(html);
    body.replaceChildren(editor);
    updatePlaceholder();
  }

  document.execCommand('defaultParagraphSeparator', false, 'p');
  session.on('opened', (board) => openEditor(board.notes));

  // --- Formatting ---

  const buttons = FORMATS.map((format) =>
    h('button', {
      type: 'button', class: 'icon-button', title: format.label, 'aria-label': format.label,
      'aria-pressed': 'false',
      onclick: () => {
        editor?.focus();
        format.apply();
        updateButtons();
      },
    }, uiIcon(format.icon)),
  );
  toolbar.append(...buttons);
  toolbar.addEventListener('mousedown', keepFocus);

  function updateButtons() {
    const isEditing = document.activeElement === editor;
    FORMATS.forEach((format, i) =>
      buttons[i].setAttribute('aria-pressed', String(isEditing && format.isActive())),
    );
  }
  document.addEventListener('selectionchange', updateButtons);

  // --- Showing, hiding and resizing ---

  function setVisible(isVisible) {
    panel.hidden = !isVisible;
    splitter.hidden = !isVisible;
    commands.refresh();
  }

  commands.register({
    id: 'view.notes',
    title: 'Show or hide notes',
    group: 'View',
    icon: 'notes',
    shortcuts: ['Mod+.'],
    global: true,
    toolbar: { order: 30 },
    isActive: () => !panel.hidden,
    run: () => setVisible(panel.hidden),
  });

  function setWidth(width) {
    const next = Math.round(clamp(width, WIDTH.min, Math.min(WIDTH.max, workspace.clientWidth / 2)));
    workspace.style.setProperty('--notes-width', `${next}px`);
    splitter.setAttribute('aria-valuenow', String(next));
  }
  splitter.setAttribute('aria-valuemin', String(WIDTH.min));
  splitter.setAttribute('aria-valuemax', String(WIDTH.max));

  splitter.addEventListener('pointerdown', (event) => {
    if (event.button === 0) splitter.setPointerCapture(event.pointerId);
  });
  splitter.addEventListener('pointermove', (event) => {
    if (!splitter.hasPointerCapture(event.pointerId)) return;
    setWidth(workspace.getBoundingClientRect().right - event.clientX);
  });
  splitter.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    setWidth(panel.offsetWidth + direction * WIDTH.step);
  });

  // Start hidden in narrow windows, where the board needs the space.
  return () => {
    setVisible(window.innerWidth >= 960);
    splitter.setAttribute('aria-valuenow', String(panel.offsetWidth));
  };
}
