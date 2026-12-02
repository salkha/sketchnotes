import { h } from './dom.js';

const TOAST_TIME = 5000;
const TOAST_TIME_WITH_ACTION = 9000;

/**
 * Show a short message at the bottom of the screen.
 * `action` adds a button: { label, run }.
 */
export function toast(message, { action } = {}) {
  const region = document.querySelector('#toasts');
  const element = h('div', { class: 'toast' }, h('span', {}, message));
  if (action) {
    const run = () => {
      element.remove();
      action.run();
    };
    element.append(h('button', { class: 'toast-action', type: 'button', onclick: run }, action.label));
  }
  region.append(element);
  setTimeout(() => element.remove(), action ? TOAST_TIME_WITH_ACTION : TOAST_TIME);
}

/** Run something and show a message if it fails. */
export async function reportErrors(task) {
  try {
    return await task();
  } catch (error) {
    if (error.status === undefined) console.error(error);
    toast(error.message);
    return undefined;
  }
}

/**
 * Ask the user to choose an option. They can't close the dialog without
 * choosing. Each option is { value, label, primary }. Resolves with its value.
 */
export function choose({ title, text, options }) {
  return new Promise((resolve) => {
    const dialog = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': 'choice-title', oncancel: (event) => event.preventDefault() },
      h('h2', { id: 'choice-title' }, title),
      h('p', {}, text),
      h(
        'div',
        { class: 'dialog-actions' },
        options.map(({ value, label, primary }) =>
          h('button', {
            type: 'button',
            class: primary ? 'pill primary' : 'pill',
            autofocus: primary,
            onclick: () => {
              dialog.remove();
              resolve(value);
            },
          }, label),
        ),
      ),
    );
    document.body.append(dialog);
    dialog.showModal();
    // Some browsers close a dialog after Escape is pressed twice, so reopen it.
    dialog.addEventListener('close', () => dialog.isConnected && dialog.showModal());
  });
}
