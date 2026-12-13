import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schedule, newCard, dueCards, DAY_MS } from './srs.mjs';
import { createVocabServer } from './server.mjs';

const T0 = 1_700_000_000_000;

test('new card is due immediately with default ease', () => {
  const card = newCard('c1', 'apple', T0);
  assert.equal(card.dueAt, T0);
  assert.equal(card.ease, 2.5);
});

test('grade 0 resets repetitions and schedules a short relearn interval', () => {
  const card = { ...newCard('c', 'a', T0), repetitions: 3, intervalMs: 10 * DAY_MS, ease: 2.4 };
  const next = schedule(card, 0, T0 + 1000);
  assert.equal(next.repetitions, 0);
  assert.ok(next.intervalMs < DAY_MS);
  assert.equal(next.dueAt, T0 + 1000 + next.intervalMs);
  assert.ok(next.ease < 2.4);
});

test('successful grades grow intervals across repetitions', () => {
  let card = newCard('c', 'a', T0);
  card = schedule(card, 2, T0);
  assert.equal(card.repetitions, 1);
  assert.equal(card.intervalMs, DAY_MS);
  card = schedule(card, 2, T0 + DAY_MS);
  assert.equal(card.repetitions, 2);
  assert.equal(card.intervalMs, 3 * DAY_MS);
  card = schedule(card, 2, T0 + 4 * DAY_MS);
  assert.ok(card.intervalMs > 3 * DAY_MS);
});

test('easy grade increases ease; hard grade lowers it but floors at 1.3', () => {
  const base = newCard('c', 'a', T0);
  const easy = schedule(base, 3, T0);
  assert.ok(easy.ease > 2.5);
  const hard = schedule(base, 1, T0);
  assert.ok(hard.ease < 2.5);
  let low = { ...base, ease: 1.3 };
  low = schedule(low, 1, T0);
  assert.ok(low.ease >= 1.3);
});

test('invalid grade throws', () => {
  assert.throws(() => schedule(newCard('c', 'a', T0), 9), /grade/);
});

test('dueCards returns only due cards earliest first', () => {
  const a = { id: 'a', dueAt: T0 + 50 };
  const b = { id: 'b', dueAt: T0 };
  const c = { id: 'c', dueAt: T0 + 9999 };
  const due = dueCards([a, b, c], T0 + 100);
  assert.deepEqual(due.map((x) => x.id), ['b', 'a']);
});

test('HTTP backend: create -> grade -> due journey', async (t) => {
  const server = createVocabServer(new Map(), () => T0);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  t.after(() => server.close());

  const health = await fetch(`${base}/health`).then((r) => r.json());
  assert.equal(health.ok, true);

  const created = await fetch(`${base}/sync/cards`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'w1', word: 'apple' }),
  }).then((r) => r.json());
  assert.equal(created.id, 'w1');

  const graded = await fetch(`${base}/sync/cards/w1/grade`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ grade: 2 }),
  }).then((r) => r.json());
  assert.equal(graded.repetitions, 1);
  assert.equal(graded.intervalMs, DAY_MS);

  const missing = await fetch(`${base}/sync/cards/nope/grade`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ grade: 2 }),
  });
  assert.equal(missing.status, 404);

  const due = await fetch(`${base}/sync/due`).then((r) => r.json());
  // After a good grade the card is due in a day, so not due at T0.
  assert.deepEqual(due.cards, []);
});
