import { createCanvas } from './canvas/canvas.js';
import { api } from './core/api.js';
import { createCommands } from './core/commands.js';
import { createIconLibrary } from './core/icon-library.js';
import { createSession } from './core/session.js';
import { features } from './features/index.js';
import { isTyping } from './ui/dom.js';
import { reportErrors } from './ui/feedback.js';

/**
 * Shared by all features. They use these parts instead of depending on each
 * other, so each one can be changed or removed separately.
 */
const commands = createCommands();
const session = createSession({ api });
const icons = createIconLibrary({ api });
const canvas = createCanvas({
  stage: document.querySelector('#stage'),
  svg: document.querySelector('#canvas'),
  icons,
});
const app = { api, commands, session, icons, canvas };

// Keep the drawing and the open board in sync.
canvas.on('change', (content) => session.update({ content }));
session.on('closing', canvas.settle);
session.on('opened', (board) => canvas.load(board.content));

document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.isComposing) return;
  // Enter should still activate a focused button.
  if (event.key === 'Enter' && event.target.closest('button, a')) return;
  const command = commands.match(event, { typing: isTyping(event.target) });
  if (!command) return;
  // Block the browser's own Ctrl shortcut even if the command can't run now.
  const hasModifier = event.ctrlKey || event.metaKey;
  if (hasModifier || commands.isEnabled(command)) event.preventDefault();
  commands.run(command.id);
});

// Dropping a file on the page would otherwise open it and leave the app.
for (const type of ['dragover', 'drop']) {
  window.addEventListener(type, (event) => {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  });
}

const starters = features.map((setup) => setup(app));

// Labels are measured to wrap them, so the font has to load first.
await Promise.allSettled(
  [400, 500, 600].map((weight) => document.fonts.load(`${weight} 13px Inter`)),
);
document.fonts.addEventListener('loadingdone', canvas.fontsChanged);

await reportErrors(icons.load);
for (const start of starters) await start?.();
document.body.classList.add('is-ready');
