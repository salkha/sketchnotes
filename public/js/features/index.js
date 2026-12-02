import { setupAccount } from './account.js';
import { setupBoardFile } from './board-file.js';
import { setupBoards } from './boards.js';
import { setupCommandMenu } from './command-menu.js';
import { setupCustomIcons } from './custom-icons.js';
import { setupDrawing } from './drawing.js';
import { setupNotes } from './notes.js';
import { setupPalette } from './palette.js';
import { setupSaving } from './saving.js';
import { setupSelectionBar } from './selection-bar.js';
import { setupToolbar } from './toolbar.js';

/**
 * Every feature, in the order they're set up. To add one, create a file with a
 * setup function and list it here. See "Adding a feature" in README.md.
 *
 * A setup function receives `app` ({ api, commands, session, icons, canvas }).
 * It can return a function to run once everything has been set up. Those run
 * in the same order, so boards.js is last: it opens the first board.
 */
export const features = [
  setupDrawing,
  setupPalette,
  setupCustomIcons,
  setupSelectionBar,
  setupNotes,
  setupSaving,
  setupToolbar,
  setupCommandMenu,
  setupBoardFile,
  setupAccount,
  setupBoards,
];
