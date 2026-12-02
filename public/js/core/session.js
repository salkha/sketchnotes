import { createEmitter } from './events.js';

/**
 * Holds the open board and saves its changes.
 *
 * Features call `update()` with what changed. Saves run one at a time, and
 * failed saves are retried until they work.
 *
 * Events:
 *   closing          Another board is about to open. Commit unfinished edits.
 *   opened(board)    A board was opened.
 *   renamed(name)    The board's name changed.
 *   status(status)   "saved", "unsaved", "saving", "offline" or "conflict".
 *   conflict(error)  The board was changed or deleted in another tab.
 */
export function createSession({ api, saveDelay = 700, retryDelay = 4000 }) {
  const events = createEmitter();
  let board = null;
  let status = 'saved';
  let lastError = null;
  let version = 0; // Goes up with every change.
  let savedVersion = 0;
  let timer = null;
  let activeSave = null;

  const hasUnsavedChanges = () => version !== savedVersion;

  function setStatus(next) {
    status = next;
    events.emit('status', status);
  }

  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }

  function update(changes) {
    if (!board) return;
    Object.assign(board, changes);
    version += 1;
    if ('name' in changes) events.emit('renamed', board.name);
    if (status === 'conflict') return; // The user has to choose a version first.
    if (status !== 'offline') setStatus('unsaved');
    schedule(status === 'offline' ? retryDelay : saveDelay);
  }

  /** Save all changes now. Returns true once everything is saved. */
  function flush() {
    activeSave ??= saveUntilDone().finally(() => {
      activeSave = null;
    });
    return activeSave;
  }

  async function saveUntilDone() {
    clearTimeout(timer);
    if (status === 'conflict') return false;
    // Keep going if something changes while a save is running.
    while (hasUnsavedChanges()) {
      const saving = version;
      if (status !== 'offline') setStatus('saving');
      try {
        const { id, name, content, notes, revision } = board;
        const saved = await api.boards.save(id, { name, content, notes, revision });
        Object.assign(board, saved);
        savedVersion = saving;
        lastError = null;
      } catch (error) {
        lastError = error;
        if (error.status === 404 || error.status === 409) {
          setStatus('conflict');
          events.emit('conflict', error);
        } else {
          setStatus('offline');
          schedule(retryDelay);
        }
        return false;
      }
    }
    setStatus('saved');
    return true;
  }

  function use(next) {
    clearTimeout(timer);
    events.emit('closing');
    board = next;
    savedVersion = version;
    lastError = null;
    events.emit('opened', board);
    setStatus('saved');
    return board;
  }

  /** Load the next board first, so edits made meanwhile are still saved. */
  async function switchTo(loadBoard) {
    const next = await loadBoard();
    events.emit('closing');
    if (board && !(await flush())) {
      throw new Error("Your latest changes aren't saved yet, so this board stays open.");
    }
    return use(next);
  }

  return {
    on: events.on,
    update,
    flush,
    hasUnsavedChanges,
    get board() {
      return board;
    },
    get status() {
      return status;
    },
    get lastError() {
      return lastError;
    },

    /** Open a board. Opening the current one again does nothing. */
    async open(id) {
      if (board?.id === id) return board;
      return switchTo(() => api.boards.get(id));
    },

    async create(fields = {}) {
      events.emit('closing');
      if (board && !(await flush())) {
        throw new Error("Your latest changes aren't saved yet, so no new board was created.");
      }
      return switchTo(() => api.boards.create({ name: 'Untitled board', ...fields }));
    },

    /** Leave the current board without saving, e.g. after deleting it. */
    async replaceWith(loadBoard) {
      const next = await loadBoard();
      await activeSave;
      return use(next);
    },

    /** Resolve a conflict by keeping this tab's version as a new board. */
    async keepAsCopy() {
      events.emit('closing');
      const copied = version;
      const { name, content, notes } = board;
      const copy = await api.boards.create({ name: `${name} (my copy)`, content, notes });
      // Keep the latest content in case it changed while the copy was being made.
      board = { ...copy, content: board.content, notes: board.notes };
      savedVersion = copied;
      lastError = null;
      events.emit('opened', board);
      setStatus(hasUnsavedChanges() ? 'unsaved' : 'saved');
      if (hasUnsavedChanges()) schedule(0);
      return board;
    },
  };
}
