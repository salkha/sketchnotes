// Boards saved as .ovi files: the drawing, notes and any uploaded icons it
// uses, as JSON. The file is complete, so it can be opened on any computer.

export const FILE_EXTENSION = '.ovi';
const FILE_FORMAT = 'ovi-board';
const FILE_VERSION = 1;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** The text of an .ovi file. `icons` are the uploaded icons the board uses. */
export function createBoardFile({ name, notes, content, icons }) {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, name, notes, content, icons });
}

/**
 * Read an .ovi file. The board's contents and notes still need checking when
 * they're opened, because anyone can change the file.
 */
export async function readBoardFile(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('This file is too large to open.');
  let data = null;
  try {
    data = JSON.parse(await file.text());
  } catch {
    // Handled below.
  }
  if (data?.format !== FILE_FORMAT) {
    throw new Error("This isn't an .ovi board file, so it can't be opened.");
  }
  if (!(data.version <= FILE_VERSION)) {
    throw new Error('This file was made with a newer version of Boardnotes.');
  }
  const isText = (value) => typeof value === 'string';
  return {
    name: isText(data.name) && data.name.trim() ? data.name : 'Uploaded board',
    notes: isText(data.notes) ? data.notes : '',
    content: data.content,
    icons: (Array.isArray(data.icons) ? data.icons : []).filter(
      (icon) => icon && isText(icon.id) && isText(icon.name) && isText(icon.image),
    ),
  };
}

/** A file name that works on Windows, Mac and Linux. */
export function safeFileName(name) {
  const safe = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/[. ]+$/, '')
    .trim()
    .slice(0, 80);
  return safe || 'Board';
}
