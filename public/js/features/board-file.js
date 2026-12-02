import { upgradeContent } from '../canvas/document.js';
import { createBoardFile, FILE_EXTENSION, readBoardFile, safeFileName } from '../core/board-file.js';
import { h } from '../ui/dom.js';
import { reportErrors, toast } from '../ui/feedback.js';
import { uiIcon } from '../ui/ui-icons.js';

/** Download a board as an .ovi file, and upload .ovi files to work on them again. */
export function setupBoardFile({ canvas, commands, icons, session }) {
  // --- Download ---

  async function download() {
    canvas.settle(); // Include a label that's still being typed.
    const board = session.board;
    // Ask where to save first, while the click still allows a file dialog.
    const target = await chooseTarget(`${safeFileName(board.name)}${FILE_EXTENSION}`);
    if (!target) return; // Cancelled.
    await target.write(
      createBoardFile({
        name: board.name,
        notes: board.notes,
        content: board.content,
        icons: ownIconsIn(board.content),
      }),
    );
    toast(`Downloaded "${target.name}". To work on it again, upload it with the upload button.`);
  }

  /** Uploaded icons, so the file works on computers that don't have them. */
  function ownIconsIn(content) {
    const ids = new Set(content.nodes.filter((node) => node.kind === 'icon').map((node) => node.icon));
    return [...ids]
      .map((id) => icons.get(id))
      .filter((icon) => icon?.image)
      .map(({ id, name, image }) => ({ id, name, image }));
  }

  // --- Upload ---

  const picker = h('input', {
    type: 'file',
    accept: FILE_EXTENSION,
    hidden: true,
    'aria-label': 'Board file',
    onchange: () => {
      const [file] = picker.files;
      picker.value = ''; // So the same file can be chosen again.
      if (file) reportErrors(() => upload(file));
    },
  });
  document.body.append(picker);

  async function upload(file) {
    const data = await readBoardFile(file);
    const newIds = await addMissingIcons(data.icons);
    const content = upgradeContent(data.content ?? {});
    for (const node of content.nodes) {
      if (newIds.has(node.icon)) node.icon = newIds.get(node.icon);
    }
    // Notes are cleaned when the board is shown, like every board's notes.
    await session.create({ name: data.name, content, notes: data.notes });
    toast(`Uploaded "${session.board.name}" as a new board.`);
  }

  /** Add uploaded icons this computer doesn't have. Returns their new ids. */
  async function addMissingIcons(fileIcons) {
    const newIds = new Map();
    for (const icon of fileIcons) {
      if (icons.get(icon.id)) continue;
      try {
        const added = icons.findByImage(icon.image) ?? (await icons.add({ name: icon.name, image: icon.image }));
        newIds.set(icon.id, added.id);
      } catch {
        // The item shows a placeholder instead of this icon.
      }
    }
    return newIds;
  }

  // --- Commands and buttons ---

  commands.register(
    {
      id: 'board.upload',
      title: 'Upload .ovi file',
      group: 'Board',
      icon: 'upload',
      toolbar: { order: 14 },
      run: () => picker.click(),
    },
    {
      id: 'board.download',
      title: 'Download as .ovi file',
      group: 'Board',
      icon: 'download',
      toolbar: { order: 15 },
      run: () => reportErrors(download),
    },
  );

  document.querySelector('#board-menu-actions').append(
    h('button', {
      type: 'button',
      class: 'menu-action',
      onclick: () => {
        document.querySelector('#board-menu').hidePopover();
        commands.run('board.upload');
      },
    }, uiIcon('upload'), 'Upload .ovi file…'),
  );
}

/**
 * Where to save: a place the user picks (Chrome and Edge), or the Downloads
 * folder. Returns null if the user cancels.
 */
async function chooseTarget(fileName) {
  if (window.showSaveFilePicker) {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: 'Board file', accept: { 'application/json': [FILE_EXTENSION] } }],
      });
      return {
        name: handle.name,
        async write(text) {
          const stream = await handle.createWritable();
          await stream.write(text);
          await stream.close();
        },
      };
    } catch (error) {
      if (error.name === 'AbortError') return null;
      // Otherwise the browser refused the dialog, so download normally.
    }
  }
  return {
    name: fileName,
    write(text) {
      // A generic type, so browsers keep the .ovi extension.
      const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }));
      h('a', { href: url, download: fileName }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    },
  };
}
