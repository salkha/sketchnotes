import { BUILT_IN_ICONS } from '../canvas/built-in-icons.js';
import { createEmitter } from './events.js';

/**
 * All icons: built-in ones and ones the user added. Archived icons are hidden
 * from the left panel but can still be found, so older boards keep showing them.
 */
export function createIconLibrary({ api }) {
  const events = createEmitter();
  const icons = new Map(BUILT_IN_ICONS.map((icon) => [icon.id, icon]));

  function setArchived(id, archived) {
    icons.set(id, { ...icons.get(id), archived });
    events.emit('change');
  }

  return {
    on: events.on,
    get: (id) => icons.get(id),
    builtIn: () => BUILT_IN_ICONS,
    custom: () => [...icons.values()].filter((icon) => icon.image && !icon.archived),
    findByImage: (image) => [...icons.values()].find((icon) => icon.image === image),

    async load() {
      for (const icon of await api.icons.list()) icons.set(icon.id, icon);
      events.emit('change');
    },
    async add(fields) {
      const icon = await api.icons.create(fields);
      icons.set(icon.id, icon);
      events.emit('change');
      return icon;
    },
    async remove(id) {
      await api.icons.remove(id);
      setArchived(id, true);
    },
    async restore(id) {
      await api.icons.restore(id);
      setArchived(id, false);
    },
  };
}
