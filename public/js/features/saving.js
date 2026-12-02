import { formatTime } from '../ui/dom.js';
import { choose, reportErrors } from '../ui/feedback.js';

const STATUS_TEXT = {
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  offline: 'Not saved',
  conflict: 'Not saved',
};

/** The save button, save status and what happens when saving fails. */
export function setupSaving({ api, canvas, commands, session }) {
  const status = document.querySelector('#save-status');
  const statusText = status.querySelector('span');
  const banner = document.querySelector('#offline-banner');

  function askBeforeLeaving(event) {
    session.flush();
    event.preventDefault();
  }

  session.on('status', (current) => {
    // Only listen while something is unsaved. Even an unused "beforeunload"
    // listener can make Chrome stall when switching pages quickly.
    if (current === 'saved') window.removeEventListener('beforeunload', askBeforeLeaving);
    else window.addEventListener('beforeunload', askBeforeLeaving);

    status.dataset.status = current;
    statusText.textContent =
      STATUS_TEXT[current] ?? `Saved ${formatTime(new Date(session.board.updated_at))}`;

    banner.hidden = current !== 'offline';
    if (banner.hidden) return;
    // Status 0 means the server couldn't be reached.
    banner.textContent = session.lastError.status
      ? `Your latest changes aren't saved: ${session.lastError.message} Keep this tab open. Boardnotes will keep trying.`
      : "Your latest changes aren't saved because Boardnotes isn't running. Keep this tab open and start Boardnotes again. Your changes will then save automatically.";
  });

  commands.register({
    id: 'board.save',
    title: 'Save',
    group: 'Board',
    icon: 'save',
    shortcuts: ['Mod+S'],
    global: true,
    toolbar: { order: 20, label: 'Save' },
    run() {
      canvas.settle();
      return session.flush();
    },
  });

  session.on('conflict', async (error) => {
    const wasDeleted = error.status === 404;
    let isResolved = false;
    while (!isResolved) {
      const choice = await choose({
        title: wasDeleted ? 'This board was deleted' : 'This board was changed in another tab',
        text: wasDeleted
          ? 'It was deleted in another tab. You can save your version as a new board.'
          : 'Save your version as a separate board, or open the other version. Opening the other version discards your unsaved changes.',
        options: wasDeleted
          ? [{ value: 'copy', label: 'Save as new board', primary: true }]
          : [
              { value: 'theirs', label: 'Open other version' },
              { value: 'copy', label: 'Save mine separately', primary: true },
            ],
      });
      // If this fails, ask again so the changes aren't lost.
      isResolved = await reportErrors(async () => {
        if (choice === 'copy') await session.keepAsCopy();
        else await session.replaceWith(() => api.boards.get(session.board.id));
        return true;
      });
    }
  });

  // This also runs when the tab closes, so a label being typed is still saved.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return;
    canvas.settle();
    session.flush();
  });
}
