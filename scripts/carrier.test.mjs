/** Whether photos and videos in a journal written with others always get across. Run with: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import './resolve-ts.mjs';
const { Carrier, NoRoom } = await import('../src/lib/carrier.ts');

console.warn = () => {};
/** Two people's devices, with what the journal says and what's online between them. */
function world() {
  const marks = new Map();
  const online = new Set();
  const person = (files) => {
    const p = { files: new Map(files.map((f) => [f.id, { theirs: false, here: true, kind: 'photo', ...f }])), did: [], on: true, told: 0, fails: null };
    p.carrier = new Carrier(
      {
        parcels: () => [...p.files.values()].map((f) => ({ ...f })),
        mark: (id) => marks.get(id),
        send: async (f) => { p.did.push(`send ${f.id}`); await p.slow; if (!p.on) throw p.fails ?? new Error('network'); if (f.big) return 'big'; online.add(f.id); return f.kind === 'video' ? 'mp4' : 'jpg'; },
        sent: (id, mark) => marks.set(id, mark),
        fetch: async (f) => { p.did.push(`fetch ${f.id}`); if (!p.on || !online.has(f.id)) throw new Error('network'); if (!p.lost) p.files.set(f.id, { ...f, here: true, theirs: true }); },
      },
      () => p.told++,
    );
    return p;
  };
  return { marks, online, person };
}

test('files go across once, photos before videos', async () => {
  const w = world();
  const ana = w.person([{ id: 'v', kind: 'video' }, { id: 'a' }, { id: 'b' }]);
  const ben = w.person([{ id: 'v', kind: 'video', here: false }, { id: 'a', here: false }, { id: 'b', here: false }]);
  await ben.carrier.run();
  assert.deepEqual(ben.did, [], 'nothing to fetch until it has been sent');
  await ana.carrier.run();
  assert.deepEqual(ana.did, ['send a', 'send b', 'send v']);
  await ben.carrier.run();
  assert.deepEqual(ben.did, ['fetch a', 'fetch b', 'fetch v']);
  await Promise.all([ana.carrier.run(), ben.carrier.run()]);
  assert.equal(ana.did.length + ben.did.length, 6, 'nothing goes twice, and nothing goes back');
});

test('what fails waits its turn, and goes once back online', async () => {
  const w = world();
  const ana = w.person([{ id: 'a' }]);
  ana.on = false;
  for (let i = 0; i < 20; i++) await ana.carrier.run();
  assert.equal(ana.did.length, 1, 'typing doesn’t set it off again');
  ana.on = true;
  await ana.carrier.run(true);
  assert.equal(w.marks.get('a'), 'jpg');
  ana.carrier.stop();
});

test('a full server is told of once, and still lets files in', async () => {
  const w = world();
  w.online.add('b'); w.marks.set('b', 'jpg');
  const ana = w.person([{ id: 'a' }, { id: 'c' }, { id: 'b', here: false }]);
  ana.on = false; ana.fails = new NoRoom('full');
  const { fetch } = ana.carrier.way;
  ana.carrier.way.fetch = async (f, m) => { ana.on = true; await fetch(f, m); ana.on = false; };
  await ana.carrier.run();
  assert.ok(ana.carrier.full);
  assert.equal(ana.told, 1);
  assert.deepEqual(ana.did, ['send a', 'fetch b']);
  ana.on = true;
  await ana.carrier.run(true);
  assert.ok(!ana.carrier.full);
  assert.ok(w.marks.has('a') && w.marks.has('c'));
});

test('a video that’s too big is said to be, and nobody asks for it', async () => {
  const w = world();
  const ana = w.person([{ id: 'v', kind: 'video', big: true }]);
  const ben = w.person([{ id: 'v', kind: 'video', here: false }]);
  await ana.carrier.run(); await ana.carrier.run(); await ben.carrier.run();
  assert.deepEqual([ana.did, ben.did], [['send v'], []]);
});

test('putting it away stops everything, and a fetch that does nothing can’t go round for ever', async () => {
  const w = world();
  const ana = w.person([{ id: 'a' }, { id: 'b' }]);
  let go;
  ana.slow = new Promise((r) => (go = r));
  const run = ana.carrier.run();
  ana.carrier.stop();
  await ana.carrier.over;
  go();
  await run;
  assert.deepEqual([ana.did, w.marks.size], [['send a'], 0]);
  w.online.add('c'); w.marks.set('c', 'jpg');
  const ben = w.person([{ id: 'c', here: false }]);
  ben.lost = true;
  await ben.carrier.run();
  assert.deepEqual(ben.did, ['fetch c']);
  ben.carrier.stop();
});
