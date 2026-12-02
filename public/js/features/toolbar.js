import { commandTooltip, h, keepFocus } from '../ui/dom.js';
import { uiIcon } from '../ui/ui-icons.js';

/** Adds a top bar button for each command with a `toolbar` setting. */
export function setupToolbar({ commands }) {
  const container = document.querySelector('#toolbar');
  const buttons = new Map();

  function refresh() {
    for (const [command, button] of buttons) {
      button.disabled = !commands.isEnabled(command);
      if (command.isActive) button.setAttribute('aria-pressed', String(command.isActive()));
    }
  }

  function render() {
    buttons.clear();
    const visible = commands
      .list()
      .filter((command) => command.toolbar)
      .sort((a, b) => a.toolbar.order - b.toolbar.order);
    for (const command of visible) {
      const { label } = command.toolbar;
      const button = h('button', {
        type: 'button',
        class: label ? 'pill' : 'icon-button',
        title: commandTooltip(command),
        'aria-label': label ? undefined : command.title,
        onclick: () => commands.run(command.id),
      }, label ?? uiIcon(command.icon));
      buttons.set(command, button);
    }
    container.replaceChildren(...buttons.values());
    refresh();
  }

  container.addEventListener('mousedown', keepFocus);
  commands.on('registered', render);
  commands.on('refresh', refresh);
  render();
}
