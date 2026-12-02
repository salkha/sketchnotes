import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSession } from '../public/js/core/session.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A fake server that stores boards in memory. */
function fakeApi() {
  const boards = new Map();
  let nextId = 1;
  const fail = (status) => Object.assign(new Error(`Failed with ${status}`), { status });
  const api = {
    saves: [],
    failWith: null,
    beforeSave: null,
    boards: {
      async get(id) {
        if (!boards.has(id)) throw fail(404);
        return structuredClone(boards.get(id));
      },
      async create(fields) {
        const board = { id: `b${nextId++}`, revision: 1, notes: '', content: {}, updated_at: '', ...fields };
        boards.set(board.id, board);
        return structuredClone(board);
      },
      async save(id, fields) {
        await api.beforeSave?.();
        if (api.failWith !== null) throw fail(api.failWith);
        const board = boards.get(id);
        if (board.revision !== fields.revision) throw fail(409);
        api.saves.push(structuredClone(fields));
        Object.assign(board, fields, { revision: fields.revision + 1 });
        return { revision: board.revision, updated_at: 'now' };
      },
    },
  };
  return api;
}

async function openSession(options = {}) {
  const api = fakeApi();
  const session = createSession({ api, saveDelay: 5, retryDelay: 20, ...options });
  await session.create({ name: 'First' });
  return { api, session };
}

test('quick changes are saved together', async () => {
  const { api, session } = await openSession();
  session.update({ notes: 'a' });
  session.update({ notes: 'ab' });
  assert.equal(session.status, 'unsaved');
  await wait(30);
  assert.equal(api.saves.length, 1);
  assert.equal(api.saves[0].notes, 'ab');
  assert.equal(session.status, 'saved');
});

test('a change made during a save is saved afterwards', async () => {
  const { api, session } = await openSession();
  api.beforeSave = async () => {
    api.beforeSave = null;
    session.update({ notes: 'second' });
  };
  session.update({ notes: 'first' });
  assert.equal(await session.flush(), true);
  assert.deepEqual(api.saves.map((save) => save.notes), ['first', 'second']);
  assert.equal(session.hasUnsavedChanges(), false);
});

test('a failed save is retried until it works', async () => {
  const { api, session } = await openSession();
  api.failWith = 0;
  session.update({ notes: 'keep me' });
  assert.equal(await session.flush(), false);
  assert.equal(session.status, 'offline');
  assert.equal(session.hasUnsavedChanges(), true);
  api.failWith = null;
  await wait(60);
  assert.equal(session.status, 'saved');
  assert.equal(api.saves.at(-1).notes, 'keep me');
});

test('switching boards saves the current one first', async () => {
  const { api, session } = await openSession();
  const first = session.board.id;
  const second = await api.boards.create({ name: 'Second' });
  session.update({ notes: 'before switching' });
  await session.open(second.id);
  assert.equal(session.board.id, second.id);
  assert.equal((await api.boards.get(first)).notes, 'before switching');
});

test("a board with changes that can't be saved stays open", async () => {
  const { api, session } = await openSession();
  const first = session.board.id;
  const second = await api.boards.create({ name: 'Second' });
  api.failWith = 0;
  session.update({ notes: 'not saved yet' });
  await assert.rejects(session.open(second.id), /aren't saved yet/);
  assert.equal(session.board.id, first);
  assert.equal(session.board.notes, 'not saved yet');
  api.failWith = null;
  assert.equal(await session.flush(), true);
});

test("a conflict stops saving and doesn't overwrite the other version", async () => {
  const { api, session } = await openSession();
  const { id, revision } = session.board;
  await api.boards.save(id, { notes: 'from another tab', revision });
  let conflicts = 0;
  session.on('conflict', () => { conflicts += 1; });

  session.update({ notes: 'mine' });
  assert.equal(await session.flush(), false);
  session.update({ notes: 'mine, edited' });
  await wait(40);
  assert.equal(conflicts, 1);
  assert.equal((await api.boards.get(id)).notes, 'from another tab');

  const copy = await session.keepAsCopy();
  assert.notEqual(copy.id, id);
  assert.equal((await api.boards.get(copy.id)).notes, 'mine, edited');
  assert.equal((await api.boards.get(id)).notes, 'from another tab');
  assert.equal(session.status, 'saved');
});
