/**
 * Create an element. Text children are added as plain text, so they can't
 * inject HTML.
 *
 *   h('button', { class: 'pill', onclick: save, 'aria-label': 'Save' }, 'Save')
 */
export function h(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined));
  return element;
}

/** Whether key presses should go to a text field instead of the drawing. */
export const isTyping = (target) =>
  target instanceof Element &&
  Boolean(target.closest('input, textarea, select, [contenteditable="true"], dialog, [popover]'));

/** Use on toolbars so clicking a button doesn't take focus from the text or drawing. */
export const keepFocus = (event) => {
  if (event.target.closest('button')) event.preventDefault();
};

const KEY_NAMES = {
  Mod: 'Ctrl', Delete: 'Del', Escape: 'Esc',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};

/** Split a shortcut into the key names shown to the user. */
export const shortcutKeys = (shortcut) => shortcut.split('+').map((key) => KEY_NAMES[key] ?? key);

/** A command's tooltip, including its shortcut. */
export const commandTooltip = ({ title, shortcuts }) =>
  shortcuts?.length ? `${title} (${shortcutKeys(shortcuts[0]).join('+')})` : title;

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' });

export const formatTime = (date) => timeFormat.format(date);

/** "Today 14:32", or the date for other days. */
export function formatEdited(isoDate) {
  const date = new Date(isoDate);
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday ? `Today ${formatTime(date)}` : dateFormat.format(date);
}
