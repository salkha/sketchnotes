import { formatEdited, h } from '../ui/dom.js';
import { reportErrors, toast } from '../ui/feedback.js';
import { uiIcon } from '../ui/ui-icons.js';

const DEFAULT_NAME = 'Untitled board';

/** The list of boards, the board name, and creating, copying and deleting boards. */
export function setupBoards({ api, canvas, commands, session }) {
  const nameInput = document.querySelector('#board-name');
  const menu = document.querySelector('#board-menu');
  const search = document.querySelector('#board-search');
  const list = document.querySelector('#board-list');
  let boards = [];

  // --- Actions ---

  const openBoard = (id) =>
    reportErrors(async () => {
      menu.hidePopover();
      await session.open(id);
      canvas.focus();
    });

  const createBoard = () =>
    reportErrors(async () => {
      menu.hidePopover();
      await session.create({ name: DEFAULT_NAME });
      nameInput.focus();
      nameInput.select();
    });

  const duplicateBoard = (id) =>
    reportErrors(async () => {
      menu.hidePopover();
      canvas.settle();
      const isOpen = id === session.board.id;
      const { name, content, notes } = isOpen ? session.board : await api.boards.get(id);
      await session.create({ name: `${name} (copy)`, content, notes });
      toast(`Copied to "${session.board.name}".`);
    });

  const deleteBoard = ({ id, name }) =>
    reportErrors(async () => {
      const isOpen = id === session.board.id;
      if (isOpen) {
        // Save first, so Undo brings back the latest version.
        canvas.settle();
        if (!(await session.flush())) {
          throw new Error("Your latest changes aren't saved yet, so this board wasn't deleted.");
        }
      }
      await api.boards.remove(id);
      toast(`"${name}" was deleted.`, {
        action: { label: 'Undo', run: () => undoDelete(id) },
      });
      if (isOpen) await session.replaceWith(loadLatest);
      await refreshList();
    });

  const undoDelete = (id) =>
    reportErrors(async () => {
      await api.boards.restore(id);
      await session.open(id);
      await refreshList();
    });

  /** Load the most recently edited board, or create the first one. */
  async function loadLatest() {
    const [latest] = await api.boards.list();
    return latest ? api.boards.get(latest.id) : api.boards.create({ name: DEFAULT_NAME });
  }

  // --- Board list ---

  async function refreshList() {
    boards = await api.boards.list();
    renderList();
  }

  function renderList() {
    const query = search.value.trim().toLowerCase();
    const matches = boards
      // The open board's new name might not be saved yet.
      .map((board) => (board.id === session.board?.id ? { ...board, name: session.board.name } : board))
      .filter((board) => board.name.toLowerCase().includes(query));
    list.replaceChildren(
      ...matches.map(boardRow),
      ...(matches.length ? [] : [h('p', { class: 'menu-empty' }, 'No boards found.')]),
    );
  }

  function boardRow(board) {
    const action = (icon, label, run) =>
      h('button', {
        type: 'button', class: 'icon-button small', title: label,
        'aria-label': `${label}: ${board.name}`, onclick: run,
      }, uiIcon(icon));
    const isOpen = board.id === session.board?.id;
    return h(
      'div',
      { class: 'board-row' },
      h(
        'button',
        {
          type: 'button', class: 'board-open',
          'aria-current': isOpen ? 'true' : undefined,
          onclick: () => openBoard(board.id),
        },
        uiIcon('board'),
        h('span', { class: 'board-row-name' }, board.name),
        h('span', { class: 'board-row-date' }, formatEdited(board.updated_at)),
      ),
      h(
        'div',
        { class: 'board-row-actions' },
        action('copy', 'Duplicate', () => duplicateBoard(board.id)),
        action('trash', 'Delete', () => deleteBoard(board)),
      ),
    );
  }

  search.addEventListener('input', renderList);
  menu.addEventListener('toggle', (event) => {
    if (event.newState !== 'open') return;
    search.value = '';
    search.focus();
    reportErrors(refreshList);
  });
  document.querySelector('#new-board').addEventListener('click', () => commands.run('board.new'));
  document.querySelector('#board-menu-actions').prepend(
    h('button', { type: 'button', class: 'menu-action', onclick: createBoard }, uiIcon('plus'), 'New board'),
  );

  // --- Name and address ---

  nameInput.addEventListener('input', () => {
    session.update({ name: nameInput.value.trim() || DEFAULT_NAME });
  });
  nameInput.addEventListener('blur', () => {
    nameInput.value = session.board?.name ?? '';
  });
  nameInput.addEventListener('keydown', (event) => {
    if (event.isComposing || !['Enter', 'Escape'].includes(event.key)) return;
    event.preventDefault();
    canvas.focus();
  });

  const showTitle = (name) => {
    document.title = `${name} – Boardnotes`;
  };
  session.on('renamed', showTitle);
  session.on('opened', (board) => {
    nameInput.value = board.name;
    showTitle(board.name);
    // Keep the board in the address, so reloading opens it again.
    history.replaceState(null, '', `#${board.id}`);
  });
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (id) openBoard(id);
  });

  // --- Commands ---

  commands.register(
    {
      id: 'board.new', title: 'New board', group: 'Board', icon: 'compose',
      shortcuts: ['N'], run: createBoard,
    },
    {
      id: 'board.duplicate', title: 'Duplicate this board', group: 'Board', icon: 'copy',
      run: () => duplicateBoard(session.board.id),
    },
    {
      id: 'board.delete', title: 'Delete this board', group: 'Board', icon: 'trash',
      run: () => deleteBoard(session.board),
    },
  );
  commands.addMenuSource(async () =>
    (await api.boards.list())
      .filter((board) => board.id !== session.board?.id)
      .map((board) => ({
        id: `board.open.${board.id}`,
        title: board.name,
        group: 'Open board',
        icon: 'board',
        run: () => openBoard(board.id),
      })),
  );

  return async () => {
    const id = location.hash.slice(1);
    try {
      if (id) await session.open(id);
    } catch {
      // That board is gone, so open the latest one instead.
    }
    if (!session.board) await reportErrors(() => session.replaceWith(loadLatest));
  };
}
