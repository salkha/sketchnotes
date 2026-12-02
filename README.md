# Boardnotes

A local app for drawing how a system works, with notes next to the drawing.
Each board's drawing and notes are saved together in a SQLite database.

## Start the app

Double-click **`Start Boardnotes.bat`**. The app opens in your browser at
http://127.0.0.1:5860. Keep the Boardnotes window open while you use the app,
and close it to stop.

You need Python 3.8 or newer and an up-to-date version of Chrome or Edge. There
is nothing else to install, and the app works offline. Only this computer can
open it.

### On a Mac

1. In Terminal, get the code with
   `git clone https://github.com/salkha/sketchnotes.git`.
2. In the new `sketchnotes` folder, double-click **`Start Boardnotes.command`**.
   A Terminal window opens. Keep it open while you use the app, and close it to
   stop. You can also run `python3 server.py` in that folder.

If macOS asks to install developer tools, accept: that installs Python. If it
says it can't open the file, right-click the file and choose **Open**.

To get the latest changes later, run `git pull` in the `sketchnotes` folder.

## Logging in

The app asks for an email and password before it shows any boards. To set or
change them, run `python3 server.py --set-login` in this folder. Changing them
logs everyone out.

The password is never saved as text: `data/login.json` holds only a scrypt hash,
and the `data` folder is never uploaded to GitHub. After 5 wrong passwords, that
address has to wait 15 minutes. A login lasts 14 days, or until you click
**Log out** in the top bar.

Online, the login comes from the environment variables `BOARDNOTES_LOGIN_EMAIL`
and `BOARDNOTES_LOGIN_HASH` instead of the file. See below.

## Put it online with Railway

The repository is ready for Railway: it has a `Dockerfile` and `railway.json`.
The website works the same as the app on your computer, with the same SQLite
database.

1. In Railway, create a project with **Deploy from GitHub repo** and choose
   this repository.
2. **Add a volume** to the service, mounted at `/data`. Boards are saved there.
   Without a volume, every deploy deletes all boards.
3. Under **Variables**, add:
   - `BOARDNOTES_LOGIN_EMAIL`: your email
   - `BOARDNOTES_LOGIN_HASH`: the `password_hash` value from your
     `data/login.json` (run `python3 server.py --set-login` first if you don't
     have one)
4. Under **Settings → Networking**, click **Generate Domain**. Open that
   address and log in.

Railway sets `PORT` and the domain itself. To use your own domain too, add it
in Railway and list it in `BOARDNOTES_ALLOWED_HOSTS` (separate several with
commas).

Run only one copy (replica) of the service, because the database is one file.
To change the password, run `--set-login` on your computer and paste the new
hash into Railway's variables.

Boards on your computer and online are separate. To move a board, download it
as an `.ovi` file and upload it on the other side.

## Your data

Boards and your own icons are saved in `data/boards.db`. To back them up, close
the Boardnotes window, then copy that file. To restore a backup, close the
window and put the copy back.

Deleted boards stay in the database for 30 days. You can only bring one back in
the app by clicking **Undo** right after deleting it.

Any browser on this computer shows the same boards at http://127.0.0.1:5860,
because they're saved in the database, not in the browser.

The `data` folder isn't uploaded to GitHub, so each computer has its own
boards. To move a board to another computer, download it as an `.ovi` file and
upload it there.

### .ovi files

- **Download:** the download button in the top bar saves the open board as an
  `.ovi` file. Chrome and Edge let you choose where to save it. Other browsers
  save it to your Downloads folder.
- **Upload:** the upload button in the top bar, or **My boards → Upload .ovi
  file**, adds the file as a new board. Any of your own icons it uses come with
  it, so it also works on another computer.

The file contains the whole board, so anyone you give it to can read the notes.

## Shortcuts

| Keys | Action |
|---|---|
| `Ctrl+K` | Search all commands, icons and boards |
| `Ctrl+S` | Save now (changes also save automatically) |
| `N` | New board |
| `V` | Select |
| `A` / `Shift+A` | Arrow left to right / right to left. It points that way whichever way you drag. Arrows that run up and down point down / up. |
| `B` / `L` | Two-way arrow / line |
| With arrows selected: `A`, `Shift+A`, `B`, `L` | Change the selected arrows, like the arrow buttons in the left panel |
| `T` / `G` | Add text / group box |
| `Enter` or double-click | Edit a label (`Shift+Enter` adds a line) |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+C` / `Ctrl+V` / `Ctrl+D` | Copy / paste (also between boards) / duplicate |
| `Delete` | Delete the selected items |
| Arrow keys | Move the selected items (hold `Shift` for small steps) |
| `Shift+F` | Show the whole board |
| `Ctrl+.` | Show or hide notes |
| Scroll / `Ctrl`+scroll | Move around / zoom |
| `Ctrl`+drag, `Space`+drag or middle-button drag | Move around |
| `Alt` while dragging | Don't snap items to the grid |

Letter keys, `Delete`, `Enter` and the arrow keys don't control the drawing while
you're typing.

## How the code is organized

The browser code is plain JavaScript modules, with no build step. After changing
it, reload the page. After changing Python code, restart the app.

```
server.py                  Starts the app
boardnotes/                Server (Python standard library only)
  database.py              SQLite file and its versioned structure
  routing.py               @route, Request and ApiError
  auth.py                  Login, password hashes and sessions
  http_server.py           HTTP, login checks, security checks and files
  api/                     One module per topic: boards, icons
public/
  js/main.js               Creates the shared parts and starts the features
  js/core/                 Doesn't depend on the page layout
    api.js                 Every call to the server
    board-file.js          Making and reading .ovi files
    commands.js            Every action, with its shortcuts and buttons
    session.js             The open board, saving and conflicts
    icon-library.js        Built-in icons and the user's own
  js/canvas/               The drawing board (the app only uses canvas.js)
    document.js            Drawing data, undo and redo
    scene.js               Positions, sizes and what's under the mouse
    connectors.js          Arrow routes and appearance
    markup.js              How each item is drawn
    view.js                Drawing on screen and zoom
    interactions.js        Mouse actions
    elements/              One file per kind of item
    built-in-icons.js      Icons that come with the app
    colors.js              Colours for items
  js/features/             One file per feature, listed in index.js
  js/ui/                   Shared interface helpers
  styles/tokens.css        Colours, font and sizes for the whole app
tests/                     Automated tests
```

## Adding a feature

1. Create a file in `public/js/features/` with a setup function. It receives the
   shared parts: `api`, `commands`, `session`, `icons` and `canvas`.
2. Add it to the list in `public/js/features/index.js`, before `setupBoards`.

Registering a command adds it to the `Ctrl+K` menu and sets up its shortcuts.
Adding `toolbar` also gives it a button in the top bar. For example, this
feature counts what's on the board. For a larger example, see
`features/board-file.js`.

```js
// public/js/features/board-stats.js
import { toast } from '../ui/feedback.js';

export function setupBoardStats({ canvas, commands, session }) {
  commands.register({
    id: 'board.stats',            // Must be unique
    title: 'Count items on this board',
    group: 'Board',
    icon: 'board',                // A name from ui/ui-icons.js
    shortcuts: ['Shift+I'],       // Optional
    toolbar: { order: 25 },       // Optional
    run() {
      canvas.settle(); // Include a label that's still being typed.
      const { nodes, edges } = session.board.content;
      toast(`This board has ${nodes.length} items and ${edges.length} arrows.`);
    },
  });
}
```

### Other changes

- **Built-in icon:** add an entry to `canvas/built-in-icons.js`.
- **New kind of item, such as a sticky note:** copy a file in `canvas/elements/`
  (`box.js` is the simplest), change it and add it to `elements/index.js`. Its
  `tiles` add it to the left panel and the `Ctrl+K` menu.
- **Server feature:** add a module to `boardnotes/api/` that uses `@route`, and
  import it in `api/__init__.py`. Then add its calls to `core/api.js`.
- **Database change:** add an entry to the end of `MIGRATIONS` in `database.py`.
  It runs once on each database, and existing boards are kept. Never edit an
  older entry. Back up `data/boards.db` first.
- **Change to how drawings are saved:** raise `CONTENT_VERSION` in
  `canvas/document.js`, and convert older boards in `upgradeContent`.
- **Colours and sizes:** edit `styles/tokens.css` for the app and
  `canvas/colors.js` for the drawing.
- **Change to .ovi files:** raise `FILE_VERSION` in `core/board-file.js`, and
  make `readBoardFile` still accept older files, so people's saved files keep
  working.

### Before adding image export or publishing

- **Image export (PNG or SVG):** `itemMarkup` in `canvas/markup.js` and
  `connectorMarkup` in `canvas/connectors.js` return SVG without using the
  app's styles, so an export can combine them into one image. For a PNG, draw
  that onto a `<canvas>`. Include the Inter font in the SVG, or text will use
  another font.
- **Website:** the server runs as a website when started with
  `--host 0.0.0.0` or when `PORT` is set (as on Railway). It then trusts the
  hosting service's proxy for the visitor's address and HTTPS, so only run it
  that way behind such a proxy.

## Tests

With Python and Node.js 22 or newer installed, run:

```
npm test
```

On a Mac, where Python is called `python3`, run the two parts separately:
`node --test "tests/*.test.js"` and `python3 -m unittest discover -s tests -t .`.

There are no packages to install. The tests use temporary databases, so they
never touch your boards. They cover saving, conflicts between tabs, undo, copy
and paste, arrow routes, shortcuts, `.ovi` files, checking loaded boards, the
server, its security checks and database upgrades. They don't click through the
app, so also try your change in the browser.

## License note

The Inter font is included under the SIL Open Font License. See
`public/fonts/LICENSE.txt`.
