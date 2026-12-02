import { h, shortcutKeys } from '../ui/dom.js';
import { uiIcon } from '../ui/ui-icons.js';

const MAX_RESULTS = 60;

/** The Ctrl+K menu, which searches every command. */
export function setupCommandMenu({ canvas, commands }) {
  const dialog = document.querySelector('#command-menu');
  const input = document.querySelector('#command-search');
  const list = document.querySelector('#command-list');
  let items = [];
  let matches = [];
  let active = 0;

  async function open() {
    if (document.querySelector('dialog[open]')) return;
    canvas.settle();
    items = await commands.menuItems();
    if (document.querySelector('dialog[open]')) return; // Another one opened meanwhile.
    input.value = '';
    search();
    dialog.showModal();
  }

  function search() {
    const query = input.value.trim().toLowerCase();
    matches = query ? rank(items, query) : groupTogether(items);
    matches = matches.slice(0, MAX_RESULTS);
    active = 0;
    render(!query);
  }

  function render(showGroups) {
    let group = null;
    const rows = [];
    matches.forEach((item, i) => {
      if (showGroups && item.group !== group) {
        group = item.group;
        rows.push(h('div', { class: 'command-group', role: 'presentation' }, group));
      }
      const [shortcut] = item.shortcuts ?? [];
      rows.push(
        h(
          'div',
          {
            class: 'command-row', role: 'option', id: `command-option-${i}`,
            onclick: () => choose(i),
            onpointermove: () => setActive(i, { scroll: false }),
          },
          item.preview?.() ?? uiIcon(item.icon),
          h('span', { class: 'command-title' }, item.title),
          shortcut ? h('span', { class: 'keys' }, shortcutKeys(shortcut).map((key) => h('kbd', {}, key))) : null,
        ),
      );
    });
    if (!matches.length) rows.push(h('p', { class: 'menu-empty' }, 'No results found.'));
    list.replaceChildren(...rows);
    list.scrollTop = 0;
    setActive(0, { scroll: false });
  }

  function setActive(index, { scroll = true } = {}) {
    active = index;
    for (const row of list.querySelectorAll('[role="option"]')) {
      const isActive = row.id === `command-option-${index}`;
      row.setAttribute('aria-selected', String(isActive));
      if (isActive && scroll) row.scrollIntoView({ block: 'nearest' });
    }
    if (matches.length) input.setAttribute('aria-activedescendant', `command-option-${index}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function choose(index) {
    const item = matches[index];
    if (!item) return;
    dialog.close();
    canvas.focus();
    item.run();
  }

  input.addEventListener('input', search);
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && matches.length) {
      event.preventDefault();
      setActive((active + step + matches.length) % matches.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(active);
    }
  });
  // Clicking outside the menu closes it.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.querySelector('#open-command-menu').addEventListener('click', open);

  commands.register({
    id: 'app.menu', title: 'Search commands', hidden: true, global: true,
    shortcuts: ['Mod+K'], run: open,
  });
}

/** Keep each group's items together, in the order the groups first appear. */
function groupTogether(items) {
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  return [...groups.values()].flat();
}

/** Items that match every word. Titles starting with the search text come first. */
function rank(items, query) {
  const words = query.split(/\s+/);
  const score = (item) => {
    const title = item.title.toLowerCase();
    if (title.startsWith(query)) return 0;
    return title.includes(` ${query}`) ? 1 : 2;
  };
  return items
    .filter((item) => {
      const text = `${item.title} ${item.group}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .sort((a, b) => score(a) - score(b));
}
