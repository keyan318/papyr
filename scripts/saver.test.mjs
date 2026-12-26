/** Whether journals saved to an account reach every device, and nothing written is ever lost. Run with: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import './resolve-ts.mjs';
const { Saver, Refused, merge, baseOf, sum } = await import('../src/lib/saver.ts');

const blank = (p) => !p.text;
const page = (id, text = '') => ({ id, title: '', text });
const book = (title, ...pages) => ({ parts: { title, ...Object.fromEntries(pages.map((p) => [`page:${p.id}`, p])) }, order: pages.map((p) => p.id) });
const copy = (x) => x && JSON.parse(JSON.stringify(x));

/** The server's rules, as in supabase/migrations/20261226060000_saved_journals.sql. */
function account() {
  const rows = new Map();
  let last = 0;
  return {
    rows,
    saves: 0,
    on: true,
    async read(after) {
      if (!this.on) throw new Error('network');
      return copy([...rows.values()].filter((r) => r.version > after).sort((a, b) => a.version - b.version).slice(0, 3));
    },
    async save(id, base, item) {
      if (!this.on) throw new Error('network');
      if (item?.parts.title === 'huge') throw new Refused('item_too_big');
      const at = rows.get(id);
      if ((at?.version ?? 0) !== base) return { conflict: copy(at) };
      this.saves++;
      rows.set(id, { id, version: ++last, item: copy(item) });
      if (this.deaf) throw new Error('network');
      return { version: last };
    },
  };
}
function device(there) {
  const d = { books: new Map(), tags: new Set(), thrown: new Set(), disk: null, kept: null, broken: false };
  const here = {
    ids: () => [...d.books.keys()],
    item: (id) => d.books.get(id),
    tagged: (id) => d.tags.has(id),
    tag: (id) => d.tags.add(id),
    put: (id, item) => d.books.set(id, item),
    remove: (id) => d.books.delete(id),
    meet: () => {},
    gone: () => [...d.thrown],
    buried: async (id) => void d.thrown.delete(id),
    settle: async () => { if (d.broken) throw new Error('disk'); d.disk = copy({ books: [...d.books], tags: [...d.tags] }); },
    keep: async (state) => void (d.kept = copy(state)),
  };
  d.start = () => (d.saver = new Saver(here, there, blank, copy(d.kept) ?? undefined));
  d.start();
  d.sync = () => d.saver.sync();
  /** The app stops, and opens again with only what was written down. */
  d.crash = () => { d.books = new Map(d.disk?.books); d.tags = new Set(d.disk?.tags); d.start(); };
  d.throwOut = (id) => { d.books.delete(id); d.thrown.add(id); };
  d.texts = (id) => { const b = d.books.get(id); return b?.order.map((p) => b.parts[`page:${p}`].text); };
  return d;
}
const pair = async (...pages) => {
  const there = account();
  const [a, b] = [device(there), device(there)];
  a.books.set('x', book('Year', ...pages));
  await a.sync();
  await b.sync();
  return { there, a, b };
};
const alike = (a, b) => assert.deepEqual([...a.books].map(([id, i]) => [id, baseOf(i)]).sort(), [...b.books].map(([id, i]) => [id, baseOf(i)]).sort());

test('a journal written on one device opens on another', async () => {
  const { a, b, there } = await pair(page('p1', 'hello'));
  assert.deepEqual(b.texts('x'), ['hello']);
  const { saves } = there;
  await a.sync(); await b.sync(); await a.sync();
  assert.equal(there.saves, saves, 'nothing is sent when nothing has changed');
});

test('more than one helping is fetched', async () => {
  const there = account();
  const [a, b] = [device(there), device(there)];
  for (let i = 0; i < 10; i++) a.books.set(`b${i}`, book(`B${i}`, page('p', String(i))));
  await a.sync(); await b.sync();
  assert.equal(b.books.size, 10);
  alike(a, b);
});

test('changes to different pages, the title and the order are put together', async () => {
  const { a, b } = await pair(page('p1', 'one'), page('p2', 'two'), page('p3', 'three'));
  a.books.set('x', book('New title', page('p1', 'one, more'), page('p2', 'two'), page('p3', 'three')));
  b.books.set('x', book('Year', page('p3', 'three'), page('p1', 'one'), page('p2', 'two, more'), page('p4', 'four')));
  await a.sync(); await b.sync(); await a.sync();
  alike(a, b);
  assert.deepEqual(a.texts('x'), ['three', 'one, more', 'two, more', 'four']);
  assert.equal(a.books.get('x').parts.title, 'New title');
});

test('the same page changed on both keeps both', async () => {
  const { a, b } = await pair(page('p1', 'start'), page('p2', 'end'));
  a.books.set('x', book('Year', page('p1', 'from a'), page('p2', 'end')));
  b.books.set('x', book('Year', page('p1', 'from b'), page('p2', 'end')));
  await a.sync(); await b.sync(); await a.sync(); await b.sync(); await a.sync();
  alike(a, b);
  assert.deepEqual(a.texts('x'), ['from b', 'from a', 'end']);
});

test('an unanswered page gives way to an answered one', async () => {
  const { a, b } = await pair(page('p1', ''));
  a.books.set('x', book('Year', page('p1', 'answer')));
  b.books.set('x', book('Year', { ...page('p1', ''), title: 'renamed' }));
  await a.sync(); await b.sync(); await a.sync();
  alike(a, b);
  assert.deepEqual(a.texts('x'), ['answer']);
});

test('a deleted journal goes everywhere, and stays gone', async () => {
  const { a, b, there } = await pair(page('p1', 'x'));
  a.throwOut('x');
  await a.sync(); await b.sync(); await a.sync(); await b.sync();
  assert.equal(b.books.size, 0);
  assert.equal(there.rows.get('x').item, null);
  assert.equal(a.thrown.size, 0);
});

test('writing beats a deletion that hadn’t seen it', async () => {
  for (const first of ['a', 'b']) {
    const { a, b } = await pair(page('p1', 'x'));
    a.throwOut('x');
    b.books.set('x', book('Year', page('p1', 'x and more')));
    if (first === 'a') { await a.sync(); await b.sync(); } else { await b.sync(); await a.sync(); }
    await a.sync(); await b.sync(); await a.sync();
    assert.deepEqual(a.texts('x'), ['x and more']);
    alike(a, b);
  }
});

test('a device that has lost its journals gets them back, and never deletes them', async () => {
  const { a, b, there } = await pair(page('p1', 'precious'));
  b.books.clear();
  await b.sync();
  assert.deepEqual(b.texts('x'), ['precious']);
  // Everything gone but what it remembers of the account.
  b.disk = null; b.crash();
  await b.sync(); await a.sync();
  assert.deepEqual(b.texts('x'), ['precious']);
  assert.ok(there.rows.get('x').item);
  alike(a, b);
});

test('an answer that never arrived doesn’t make a second copy of the page', async () => {
  const { a, there } = await pair(page('p1', 'one'));
  a.books.set('x', book('Year', page('p1', 'one two')));
  there.deaf = true;
  await assert.rejects(a.sync());
  there.deaf = false;
  a.books.set('x', book('Year', page('p1', 'one two three')));
  await a.sync();
  assert.deepEqual(a.texts('x'), ['one two three']);
  assert.equal(there.rows.get('x').item.order.length, 1);
});

test('stopping at any moment never puts old writing over new', async () => {
  const { a, b, there } = await pair(page('p1', 'one'));
  a.books.set('x', book('Year', page('p1', 'one two')));
  await a.sync();
  b.broken = true; // It's fetched, but can't be written down.
  await assert.rejects(b.sync());
  b.broken = false;
  b.crash();
  await b.sync(); await a.sync();
  assert.deepEqual(b.texts('x'), ['one two']);
  assert.deepEqual(there.rows.get('x').item.parts['page:p1'].text, 'one two');
});

test('what’s written offline goes when it can', async () => {
  const { a, b, there } = await pair(page('p1', 'one'));
  there.on = false;
  a.books.set('x', book('Year', page('p1', 'on the train')));
  a.books.set('y', book('New', page('q', 'also')));
  await assert.rejects(a.sync());
  assert.ok(a.saver.waiting);
  there.on = true;
  await a.sync(); await b.sync();
  assert.ok(!a.saver.waiting);
  alike(a, b);
});

test('one the account won’t take doesn’t hold up the rest', async () => {
  const { a, there } = await pair(page('p1', 'one'));
  a.books.set('h', book('huge'));
  a.books.set('z', book('Fine', page('q', 'ok')));
  await a.sync();
  assert.ok(there.rows.get('z') && !there.rows.get('h'));
  assert.ok(a.saver.refused.has('h'));
  a.books.set('h', book('smaller'));
  await a.sync();
  assert.ok(there.rows.get('h') && !a.saver.refused.size);
});

test('typing while it’s being sent isn’t lost', async () => {
  const { a, b, there } = await pair(page('p1', 'one'));
  const save = there.save.bind(there);
  there.save = async (...args) => { const r = await save(...args); a.books.set('x', book('Year', page('p1', 'one two three'))); return r; };
  a.books.set('x', book('Year', page('p1', 'one two')));
  await a.sync();
  there.save = save;
  assert.ok(a.saver.waiting);
  await a.sync(); await b.sync();
  assert.deepEqual(b.texts('x'), ['one two three']);
});

test('fields in another order are the same content', () => {
  assert.equal(sum({ a: 1, b: { c: [2], d: undefined } }), sum({ b: { c: [2] }, a: 1 }));
  assert.notEqual(sum('ab'), sum('ba'));
  const item = book('Year', page('p1', 'x'));
  assert.deepEqual(merge(baseOf(item), item, item, blank), item);
});

test('three devices writing at random end up alike, with every word', async () => {
  let seed = 7;
  const roll = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 40; round++) {
    const there = account();
    const devices = [device(there), device(there), device(there)];
    devices[0].books.set('x', book('Year', page('p0', 'start')));
    for (const d of devices) await d.sync();
    const words = [];
    for (let i = 0; i < 30; i++) {
      const d = devices[roll(3)];
      if (roll(3) === 0) { await d.sync(); continue; }
      const b = d.books.get('x');
      const word = `<${round}.${i}>`;
      words.push(word);
      const id = b.order[roll(b.order.length)];
      const at = b.parts[`page:${id}`];
      if (roll(4) === 0) d.books.set('x', { parts: { ...b.parts, [`page:n${i}`]: page(`n${i}`, word) }, order: [...b.order, `n${i}`] });
      else d.books.set('x', { ...b, parts: { ...b.parts, [`page:${id}`]: { ...at, text: at.text + word } } });
      if (roll(6) === 0 && d.kept) { await d.saver.sync(); d.crash(); }
    }
    for (let i = 0; i < 3; i++) for (const d of devices) await d.sync();
    alike(devices[0], devices[1]); alike(devices[1], devices[2]);
    const all = devices[0].texts('x').join();
    words.forEach((w) => assert.ok(all.includes(w), `${w} was lost`));
  }
});
