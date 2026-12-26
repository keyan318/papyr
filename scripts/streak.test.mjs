/** Whether the streak counts the days the reader wrote, and only those. Run with: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import './resolve-ts.mjs';
const { amount, streakOf, writtenTimes } = await import('../src/lib/streak.ts');
const { cleanReader } = await import('../src/lib/clean.ts');

const now = new Date(2026, 11, 26, 9);
const ago = (n, hour = 12) => new Date(2026, 11, 26 - n, hour).getTime();
const text = (t) => ({ type: 'doc', content: [{ type: 'paragraph', content: t ? [{ type: 'text', text: t }] : [] }] });
const page = (createdAt, t) => ({ id: 'p', createdAt, title: '', doc: text(t), media: [] });

test('days in a row are counted, each once', () => {
  assert.deepEqual(streakOf([], now), { days: 0, today: false });
  assert.deepEqual(streakOf([ago(0, 1), ago(0, 8), ago(1), ago(2, 23)], now), { days: 3, today: true });
});
test('a day not written yet doesn’t end it, and a missed one does', () => {
  assert.deepEqual(streakOf([ago(1), ago(2)], now), { days: 2, today: false });
  assert.deepEqual(streakOf([ago(2), ago(3)], now), { days: 0, today: false });
  assert.deepEqual(streakOf([ago(0), ago(2)], now), { days: 1, today: true });
});
test('it runs through a change of the clocks', () => {
  const all = Array.from({ length: 366 }, (_, i) => ago(i, 0));
  assert.equal(streakOf(all, now).days, 366);
});
test('only the reader’s own writing counts', () => {
  const books = [{ pages: [page(ago(0), ''), page(ago(1), 'hello')] }, { together: { id: 'x' }, pages: [page(ago(0), 'theirs')] }];
  assert.deepEqual(writtenTimes(books, {}), [ago(1)]);
  assert.deepEqual(writtenTimes(books, { wrote: [ago(0)] }), [ago(0), ago(1)]);
});
test('letters and pictures are writing, printed questions aren’t', () => {
  assert.equal(amount(text('four')), 4);
  assert.equal(amount({ type: 'doc', content: [{ type: 'picture' }, { type: 'prompt', attrs: { text: 'Why?' } }] }), 1);
});
test('the days come back from a backup', () => {
  assert.deepEqual(cleanReader({ name: 'A', since: 1, wrote: [5, 'x', null] }).wrote, [5]);
});
