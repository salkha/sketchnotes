import { createEmitter } from './events.js';

/**
 * Everything the user can do is registered as a command. A registered command
 * automatically appears in the Ctrl+K menu, responds to its shortcuts and, if
 * it has a `toolbar` setting, gets a button in the top bar.
 *
 * @typedef {object} Command
 * @property {string} id              Unique, e.g. "board.save".
 * @property {string} title           Shown in menus and tooltips.
 * @property {string} [group]         Heading in the Ctrl+K menu.
 * @property {string} [icon]          A name from ui/ui-icons.js.
 * @property {string[]} [shortcuts]   E.g. ["Mod+S"]. Mod is Ctrl, or Cmd on a Mac.
 * @property {boolean} [global]       The shortcut also works while typing.
 * @property {boolean} [hidden]       Leave it out of the Ctrl+K menu.
 * @property {{order: number, label?: string}} [toolbar]  Adds a top bar button.
 * @property {() => boolean} [isEnabled]
 * @property {() => boolean} [isActive]  For on/off buttons.
 * @property {() => unknown} run
 */

/** Describe a key press in the same format as a command's shortcuts. */
export function shortcutFrom(event) {
  const single = event.key.length === 1;
  const key = event.key === ' ' ? 'Space' : single ? event.key.toUpperCase() : event.key;
  const isLetter = single && key.toLowerCase() !== key.toUpperCase();
  const parts = [];
  if (event.ctrlKey || event.metaKey) parts.push('Mod');
  if (event.altKey) parts.push('Alt');
  // For symbols, Shift is already part of the character typed.
  if (event.shiftKey && (!single || isLetter)) parts.push('Shift');
  return [...parts, key].join('+');
}

export function createCommands() {
  const events = createEmitter();
  /** @type {Map<string, Command>} */
  const commands = new Map();
  const menuSources = [];

  const isEnabled = (command) => command.isEnabled?.() ?? true;

  return {
    on: events.on,

    /** @param {...Command} added */
    register(...added) {
      for (const command of added) {
        if (commands.has(command.id)) throw new Error(`Command "${command.id}" already exists.`);
        commands.set(command.id, command);
      }
      events.emit('registered');
    },

    /**
     * Add changing entries, such as the list of boards, to the Ctrl+K menu.
     * The function returns commands, or a promise of them.
     */
    addMenuSource(source) {
      menuSources.push(source);
    },

    async menuItems() {
      const extra = await Promise.all(
        menuSources.map(async (source) => {
          try {
            return await source();
          } catch {
            return []; // One failing source shouldn't empty the whole menu.
          }
        }),
      );
      const own = [...commands.values()].filter((command) => !command.hidden && isEnabled(command));
      return [...own, ...extra.flat()];
    },

    list: () => [...commands.values()],
    isEnabled,

    run(id) {
      const command = commands.get(id);
      if (!command) throw new Error(`Unknown command "${id}".`);
      return isEnabled(command) ? command.run() : undefined;
    },

    /** Find the command for a key press. */
    match(event, { typing }) {
      const shortcut = shortcutFrom(event);
      return [...commands.values()].find(
        (command) => command.shortcuts?.includes(shortcut) && (command.global || !typing),
      );
    },

    /** Tell buttons to update after something that affects commands changes. */
    refresh: () => events.emit('refresh'),
  };
}
