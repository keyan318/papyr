/** Whether people writing together see each other come, move and go, and nothing else gets through. Run with: npm test */
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import './resolve-ts.mjs';
const { Company } = await import('../src/lib/company.ts');

const caret = { anchor: { tname: 'body:p0', assoc: 0 }, head: { item: { client: 7, clock: 3 }, assoc: 0 } };

/** People on one channel. What each sends reaches all the others. */
function channel() {
  const all = [];
  return (name, hue) => {
    const me = { sent: [] };
    me.company = new Company((m) => {
      me.sent.push(m);
      for (const o of all) if (o !== me && o.in) o.company.heard(JSON.parse(JSON.stringify(m)));
    }, () => {});
    me.arrive = (page = null) => {
      me.in = true;
      me.company.joined();
      me.company.meet(name, hue);
      me.company.here({ page, caret: null });
      mock.timers.tick(300);
    };
    me.sees = () => me.company.view?.map((p) => `${p.name} ${p.page}`);
    all.push(me);
    return me;
  };
}
const timed = (name, run) =>
  test(name, () => {
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1e12 });
    try {
      run(channel());
    } finally {
      mock.timers.reset();
    }
  });

timed('everyone sees who is on which page, including who was there first', (person) => {
  const [a, b, c] = [person('Ana', 0), person('Ben', 1), person('Cy', 2)];
  a.arrive('p0');
  assert.deepEqual(a.sees(), []);
  b.arrive('p1');
  c.arrive();
  assert.deepEqual(a.sees(), ['Ben p1', 'Cy null']);
  assert.deepEqual(b.sees(), ['Ana p0', 'Cy null']);
  assert.deepEqual(c.sees(), ['Ana p0', 'Ben p1']);
  b.company.here({ page: 'p0', caret });
  mock.timers.tick(300);
  assert.deepEqual(a.company.view[0].caret, caret);
});

timed('moves are gathered up, and not sent when no one is there to see', (person) => {
  const a = person('Ana', 0);
  a.arrive('p0');
  const before = a.sent.length;
  for (let i = 0; i < 20; i++) a.company.here({ page: `p${i}`, caret: null });
  mock.timers.tick(1000);
  assert.equal(a.sent.length, before);
  const b = person('Ben', 1);
  b.arrive('p0');
  const then = a.sent.length;
  for (let i = 0; i < 20; i++) a.company.here({ page: `q${i}`, caret: null });
  mock.timers.tick(1000);
  assert.equal(a.sent.length, then + 1);
  assert.deepEqual(b.sees(), ['Ana q19']);
});

timed('someone who leaves goes at once, and someone cut off goes after a while', (person) => {
  const [a, b, c] = [person('Ana', 0), person('Ben', 1), person('Cy', 2)];
  for (const p of [a, b, c]) p.arrive('p0');
  b.in = false;
  b.company.leave();
  assert.deepEqual(a.sees(), ['Cy p0']);
  // Cy's connection drops without a word.
  c.company.lost();
  assert.equal(c.company.view, null);
  mock.timers.tick(60000);
  assert.deepEqual(a.sees(), ['Cy p0']);
  mock.timers.tick(40000);
  assert.deepEqual(a.sees(), []);
  c.company.joined();
  assert.deepEqual(a.sees(), ['Cy p0']);
  assert.deepEqual(c.sees(), ['Ana p0']);
});

timed('only names, pages and carets get in', (person) => {
  const a = person('Ana', 0);
  a.arrive();
  for (const bad of [null, 'x', 4, {}, { key: '<b>' }, { key: 5 }, { key: 'x'.repeat(99) }]) a.company.heard(bad);
  assert.deepEqual(a.company.view, []);
  a.company.heard({ key: 'e1', name: 'N'.repeat(500), hue: 'red;position:fixed', page: { a: 1 }, caret: { anchor: { tname: 'pages' }, head: caret.head }, evil: 1 });
  assert.deepEqual(a.company.view, [{ key: 'e1', name: 'N'.repeat(80), hue: 0, page: null, caret: null }]);
  a.company.heard({ key: 'e1', name: 4, hue: 99, page: 'p', caret: { anchor: { item: { client: -1, clock: 1e99 }, tname: 'body:p0', x: 1 }, head: { type: { client: 1, clock: 2, z: 3 } } } });
  assert.deepEqual(a.company.view, [{ key: 'e1', name: 'Someone', hue: 4, page: 'p', caret: { anchor: { tname: 'body:p0', assoc: 0 }, head: { type: { client: 1, clock: 2 }, assoc: 0 } } }]);
  for (let i = 0; i < 100; i++) a.company.heard({ key: `f${i}`, name: 'Flood' });
  assert.ok(a.company.view.length <= 12);
});
