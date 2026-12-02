import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routePoints } from '../public/js/canvas/connectors.js';
import { CONTENT_VERSION, createDocument, upgradeContent } from '../public/js/canvas/document.js';
import { createCommands, shortcutFrom } from '../public/js/core/commands.js';
import { createBoardFile, readBoardFile, safeFileName } from '../public/js/core/board-file.js';

function documentWithArrow() {
  const doc = createDocument();
  const a = doc.addNode({ kind: 'icon', x: 0, y: 0 });
  const b = doc.addNode({ kind: 'icon', x: 200, y: 0 });
  const edge = doc.addEdge({ from: { node: a.id }, to: { node: b.id } });
  doc.commit();
  return { doc, a, b, edge };
}

// --- Document ---

test('undo and redo', () => {
  const { doc, a } = documentWithArrow();
  doc.node(a.id).x = 50;
  assert.equal(doc.commit(), true);
  doc.undo();
  assert.equal(doc.node(a.id).x, 0);
  doc.redo();
  assert.equal(doc.node(a.id).x, 50);
});

test('committing without changes adds no undo step', () => {
  const { doc } = documentWithArrow();
  assert.equal(doc.commit(), false);
  doc.undo();
  assert.equal(doc.canUndo(), false);
});

test('changes in progress are neither saved nor kept after a rollback', () => {
  const { doc, a } = documentWithArrow();
  doc.node(a.id).x = 999;
  assert.equal(doc.toContent().nodes[0].x, 0);
  doc.rollback();
  assert.equal(doc.node(a.id).x, 0);
});

test('removing an item removes its arrows', () => {
  const { doc, a } = documentWithArrow();
  doc.remove([a.id]);
  assert.equal(doc.nodes.length, 1);
  assert.equal(doc.edges.length, 0);
});

test('copied items keep their arrows, attached to the copies', () => {
  const { doc, a, b } = documentWithArrow();
  const copied = doc.copy([a.id, b.id], () => assert.fail('nothing should be detached'));
  doc.paste(copied, 10, 20);
  const [, , copyA, copyB] = doc.nodes;
  assert.deepEqual([copyA.x, copyA.y], [10, 20]);
  assert.deepEqual(doc.edges[1].from, { node: copyA.id });
  assert.deepEqual(doc.edges[1].to, { node: copyB.id });
  assert.equal(new Set([...doc.nodes, ...doc.edges].map((item) => item.id)).size, 6);
});

test('an arrow copied without its items becomes a free arrow', () => {
  const { doc, edge } = documentWithArrow();
  const copied = doc.copy([edge.id], (_, end) => ({ x: end === 'from' ? 1 : 2, y: 0 }));
  doc.paste(copied, 10, 10);
  assert.deepEqual(doc.edges[1].from, { x: 11, y: 10 });
  assert.deepEqual(doc.edges[1].to, { x: 12, y: 10 });
});

test('content from a newer version is refused', () => {
  assert.throws(() => upgradeContent({ version: CONTENT_VERSION + 1 }), /newer version/);
  assert.deepEqual(upgradeContent({}), { version: CONTENT_VERSION, nodes: [], edges: [] });
});

// --- Arrow routes ---

const item = (x, y, w = 100, h = 100) => ({
  point: { x: x + w / 2, y: y + h / 2 },
  rect: { x, y, w, h },
});

test('arrows between aligned items are straight', () => {
  const points = routePoints('elbow', item(0, 0), item(300, 0));
  assert.equal(points.length, 2);
  assert.equal(points[0].y, points[1].y);
  assert.ok(points[0].x > 100 && points[1].x < 300);
});

test('small differences in height do not cause a bend', () => {
  assert.equal(routePoints('elbow', item(0, 0), item(300, 8)).length, 2);
});

test('arrows between items at different heights use right angles', () => {
  const points = routePoints('elbow', item(0, 0), item(300, 200));
  assert.equal(points.length, 4);
  for (let i = 1; i < points.length; i += 1) {
    assert.ok(points[i].x === points[i - 1].x || points[i].y === points[i - 1].y);
  }
});

test('free ends stay exactly where they were placed', () => {
  const free = { point: { x: 400, y: 57 }, rect: null };
  for (const route of ['straight', 'elbow']) {
    assert.deepEqual(routePoints(route, item(0, 0), free).at(-1), free.point);
    assert.deepEqual(routePoints(route, free, item(0, 0))[0], free.point);
  }
});

test('overlapping items always give valid points', () => {
  const inside = item(40, 40, 20, 20);
  const box = { ...item(0, 0, 400, 400), isContainer: true };
  for (const [from, to] of [[item(0, 0), item(0, 0)], [item(0, 0), item(20, 10)], [inside, box], [box, inside]]) {
    for (const route of ['straight', 'elbow']) {
      for (const { x, y } of routePoints(route, from, to, 11, true)) {
        assert.ok(Number.isFinite(x) && Number.isFinite(y));
      }
    }
  }
});

// --- Commands ---

const press = (key, modifiers = {}) => ({
  key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...modifiers,
});

test('key presses become shortcuts', () => {
  assert.equal(shortcutFrom(press('s', { ctrlKey: true })), 'Mod+S');
  assert.equal(shortcutFrom(press('Z', { metaKey: true, shiftKey: true })), 'Mod+Shift+Z');
  assert.equal(shortcutFrom(press('ArrowLeft', { shiftKey: true })), 'Shift+ArrowLeft');
  assert.equal(shortcutFrom(press('+', { shiftKey: true })), '+');
});

test('only global shortcuts work while typing', () => {
  const commands = createCommands();
  commands.register(
    { id: 'delete', title: 'Delete', shortcuts: ['Delete'], run() {} },
    { id: 'save', title: 'Save', shortcuts: ['Mod+S'], global: true, run() {} },
  );
  assert.equal(commands.match(press('Delete'), { typing: true }), undefined);
  assert.equal(commands.match(press('Delete'), { typing: false }).id, 'delete');
  assert.equal(commands.match(press('s', { ctrlKey: true }), { typing: true }).id, 'save');
});

test('disabled commands do not run, and ids must be unique', () => {
  const commands = createCommands();
  let runs = 0;
  let enabled = false;
  const command = { id: 'x', title: 'X', isEnabled: () => enabled, run: () => { runs += 1; } };
  commands.register(command);
  commands.run('x');
  enabled = true;
  commands.run('x');
  assert.equal(runs, 1);
  assert.throws(() => commands.register(command), /already exists/);
});

// --- Checking loaded boards ---

test('valid boards load unchanged', () => {
  const content = {
    version: 1,
    nodes: [
      { id: 'a1', kind: 'icon', icon: 'database', label: 'DB', color: 'green', x: 0, y: 0, w: 128, h: 104 },
      { id: 'b2', kind: 'box', label: 'Anything', color: 'slate', x: 200, y: 0, w: 160, h: 80 },
    ],
    edges: [{ id: 'e1', from: { node: 'a1' }, to: { x: 5, y: 6 }, arrow: 'both', route: 'auto', dashed: true, color: 'red', label: 'x' }],
  };
  assert.deepEqual(upgradeContent(structuredClone(content)), content);
});

test('broken or harmful items are removed or repaired', () => {
  const cleaned = upgradeContent({
    nodes: [
      { id: 'ok', kind: 'box', x: 1, y: 2, w: '"><script>alert(1)</script>', label: 5, extra: { a: 1 } },
      { id: 'bad"id', kind: 'box', x: 0, y: 0 },
      { id: 'unknown', kind: 'not-a-kind', x: 0, y: 0 },
      { id: 'no-position', kind: 'box', x: '1', y: 2 },
      { id: 'ok', kind: 'text', x: 0, y: 0 },
      null,
    ],
    edges: [
      { id: 'e1', from: { node: 'ok' }, to: { node: 'missing' } },
      { id: 'e2', from: { node: 'ok' }, to: { x: 1, y: Infinity } },
      { id: 'e3', from: { node: 'ok' }, to: { x: 1, y: 1 }, arrow: '<b>', route: 'x', dashed: 'yes', label: {} },
    ],
  });
  assert.deepEqual(cleaned.nodes, [{ id: 'ok', kind: 'box', x: 1, y: 2, w: 160, h: 80, label: '' }]);
  assert.deepEqual(cleaned.edges, [{
    id: 'e3', from: { node: 'ok' }, to: { x: 1, y: 1 }, arrow: 'one', route: 'auto', dashed: false, color: 'slate', label: '',
  }]);
  assert.deepEqual(upgradeContent('not a board'), { version: CONTENT_VERSION, nodes: [], edges: [] });
});

// --- .ovi files ---

const oviFile = (text) => new File([text], 'board.ovi');

test('.ovi files keep the whole board', async () => {
  const board = {
    name: 'Shop – Größe 👟',
    notes: '<p>Notes</p>',
    content: { version: 1, nodes: [{ id: 'a1', kind: 'box', x: 0, y: 0, w: 160, h: 80, label: 'x' }], edges: [] },
    icons: [{ id: 'i1', name: 'Logo', image: 'data:image/png;base64,AAAA' }],
  };
  assert.deepEqual(await readBoardFile(oviFile(createBoardFile(board))), board);
});

test('other files are refused', async () => {
  for (const text of ['', 'not json', '{"name":"x"}', '[]', 'null', '{"format":"ovi-board","version":"x"}']) {
    await assert.rejects(readBoardFile(oviFile(text)), /isn't an \.ovi board file|newer version/, text);
  }
  await assert.rejects(readBoardFile(oviFile('{"format":"ovi-board","version":2}')), /newer version/);
});

test('missing or broken parts of an .ovi file get safe defaults', async () => {
  const data = await readBoardFile(oviFile(JSON.stringify({
    format: 'ovi-board', version: 1, name: '  ', notes: 5, icons: [{ id: 'x' }, null, { id: 'i', name: 'n', image: 'd' }],
  })));
  assert.equal(data.name, 'Uploaded board');
  assert.equal(data.notes, '');
  assert.deepEqual(data.icons, [{ id: 'i', name: 'n', image: 'd' }]);
});

test('board files are named safely', () => {
  assert.equal(safeFileName('Shop: checkout/v2?'), 'Shop- checkout-v2-');
  assert.equal(safeFileName('  ... '), 'Board');
  assert.equal(safeFileName('Größe 👟'), 'Größe 👟');
});
