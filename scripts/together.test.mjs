/** Whether two people writing in one journal always end up with the same journal. Run with: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { yXmlFragmentToProsemirrorJSON } from '@tiptap/y-tiptap';
import * as Y from 'yjs';

import './resolve-ts.mjs';
const { bodyOf, dress, fill, lookOfRoom, markOf, pageIds, readPages, setMark, titleOf } = await import('../src/lib/room-doc.ts');
const { mergeKept, Room, toBytes, toText } = await import('../src/lib/room.ts');

const text = (t, marks) => ({ type: 'text', ...(marks && { marks }), text: t });
const para = (...content) => ({ type: 'paragraph', ...(content.length && { content }) });
const BOOK = {
  id: 'b1', title: 'Us', cloth: '#24363F', ink: '#FFFFFF', createdAt: 1, cover: { layout: 'band', face: 'young', byline: 'Ana', photo: { id: 'front', kind: 'photo', uri: '/x', width: 1, height: 1 } },
  pages: [
    { id: 'p0', createdAt: 5, title: 'First', media: [{ id: 'm1', kind: 'photo', uri: '/m1', width: 2, height: 1 }], doc: { type: 'doc', content: [para(text('Hello '), text('you', [{ type: 'bold' }, { type: 'textStyle', attrs: { color: '#2F49A6' } }])), { type: 'picture', attrs: { mediaId: 'm1', kind: 'photo', ratio: 2, size: 1, align: 'left' } }, { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [para(text('milk 🥛'))] }] }] } },
    { id: 'p1', createdAt: 6, title: '', doc: null, media: [] },
  ],
};

/** A server in memory. Each `line` is one person's way to it, which can be cut. */
function server() {
  const rows = [];
  const ears = new Set();
  let last = 0;
  let packed = 0;
  const s = { rows, gone: false, get packed() { return packed; } };
  s.line = () => {
    const line = {
      on: true, deafened: false,
      async guard() { await null; if (!line.on) throw new Error('network'); },
      async read() { await line.guard(); return s.gone ? null : { last, packed }; },
      async changes(after) { await line.guard(); return rows.filter((r) => r.seq > after).slice(0, 200); },
      async write(data) {
        await line.guard();
        if (s.gone) throw new Error('not_a_writer');
        const seq = ++last;
        rows.push({ seq, data });
        ears.forEach((e) => e(data.length > 5000 ? { seq } : { seq, data }));
        if (line.dropReply) { line.dropReply = false; throw new Error('network'); }
        return seq;
      },
      async pack(upto, data) { await line.guard(); if (upto <= packed) return; rows.splice(0, rows.filter((r) => r.seq <= upto).length, { seq: upto, data }); packed = upto; },
      listen(heard, joined) { const ear = (c) => line.on && !line.deafened && heard(c); ears.add(ear); joined(); return () => ears.delete(ear); },
    };
    return line;
  };
  return s;
}
function drawer() {
  const d = { kept: undefined, held: null, load: async () => d.kept, keep: async (k) => { d.kept = d.kept ? mergeKept(d.kept, k) : k; }, unsent: () => (d.held ? [d.held] : []), hold: (x) => { d.held = x; } };
  return d;
}
const until = async (ok, what) => { for (let i = 0; i < 400; i++) { if (ok()) return; await new Promise((r) => setTimeout(r, 10)); } assert.fail(`never happened: ${what}`); };
const seen = (room) => readPages(room.doc, []).map((p) => [p.id, p.title, JSON.stringify(p.doc)]);
/** Writes as the page on screen does: in a copy of its own, handed over as a change. */
async function type(room, change) {
  const copy = new Y.Doc();
  Y.applyUpdate(copy, toBytes(await room.exchange(toText(Y.encodeStateVector(copy)), null)));
  const before = Y.encodeStateVector(copy);
  copy.transact(() => change(copy));
  await room.exchange(toText(Y.encodeStateVector(copy)), toText(Y.encodeStateAsUpdate(copy, before)));
}
const addLine = (pageId, words) => (doc) => { const p = new Y.XmlElement('paragraph'); p.insert(0, [new Y.XmlText(words)]); const b = bodyOf(doc, pageId); b.insert(b.length, [p]); };
async function pair() {
  const s = server();
  const [la, lb, da, db] = [s.line(), s.line(), drawer(), drawer()];
  const a = new Room(la, da, () => {});
  await a.ready;
  fill(a.doc, BOOK);
  await a.open();
  const b = new Room(lb, db, () => {});
  await b.open();
  return { s, a, b, la, lb, da, db, done: () => Promise.all([a.close(), b.close()]) };
}

test('a journal comes out as it went in, and as the editor reads it', async () => {
  const doc = new Y.Doc();
  fill(doc, BOOK);
  const first = readPages(doc, BOOK.pages);
  const [page, blank, ...rest] = first;
  assert.deepEqual(page, BOOK.pages[0]);
  // Nothing new, so nothing is drawn or saved again.
  assert.equal(readPages(doc, first), first);
  assert.deepEqual([blank.id, blank.doc, rest.length], ['n1', null, 0]);
  assert.deepEqual(yXmlFragmentToProsemirrorJSON(bodyOf(doc, 'p0')).content.length, 3);
  assert.deepEqual(yXmlFragmentToProsemirrorJSON(bodyOf(doc, 'p0')).content[2], BOOK.pages[0].doc.content[2]);
  assert.equal(lookOfRoom(doc).title, 'Us');
  assert.doesNotMatch(toText(Y.encodeStateAsUpdate(doc)) + JSON.stringify(doc.getMap('book').toJSON()), /\/x|\/m1|uri/);
  assert.deepEqual(lookOfRoom(doc).cover.photo, { id: 'front', kind: 'photo', uri: '', width: 1, height: 1 });
});

test('two people writing at once see the same thing', async () => {
  const { a, b, done } = await pair();
  await Promise.all([type(a, addLine('p0', 'from Ana')), type(b, addLine('p0', 'from Ben')), type(b, (d) => titleOf(d, 'p0').insert(5, ' day'))]);
  await until(() => JSON.stringify(seen(a)) === JSON.stringify(seen(b)) && /Ana/.test(seen(a)) && /Ben/.test(seen(a)), 'both agree');
  assert.equal(seen(a)[0][1], 'First day');
  await done();
});

test('writing offline on the same blank page meets on one page', async () => {
  const { a, b, la, lb, done } = await pair();
  la.on = lb.on = false;
  await type(a, addLine('n1', 'Ana was here'));
  await type(a, addLine('n2', 'and here'));
  await type(b, addLine('n1', 'Ben was here'));
  await until(() => a.view.state === 'offline' && b.view.state === 'offline', 'both offline');
  la.on = lb.on = true;
  await Promise.all([a.refresh(), b.refresh()]);
  await until(() => JSON.stringify(seen(a)) === JSON.stringify(seen(b)) && /Ben/.test(seen(a)), 'both agree');
  assert.deepEqual(pageIds(a.doc), ['p0', 'n1', 'n2', 'n3']);
  assert.match(seen(a)[1][2], /Ana was here/);
  assert.match(seen(a)[1][2], /Ben was here/);
  await done();
});

test('what was written offline is sent after the app was closed', async () => {
  const { s, a, b, lb, db, done } = await pair();
  lb.on = false;
  await type(b, addLine('p0', 'on the train'));
  // Killed at once: nothing but what was held straight away is left.
  db.kept = undefined;
  assert.ok(db.held);
  const again = new Room(s.line(), db, () => {});
  await again.open();
  await until(() => /on the train/.test(seen(a)), 'Ana gets it');
  assert.equal(db.held, null);
  await again.close();
  await done();
});

test('missed messages, lost answers and long changes are made up for', async () => {
  const { a, b, la, lb, done } = await pair();
  lb.deafened = true;
  await type(a, addLine('p0', 'missed'));
  await until(() => a.view.state === 'live' && !a.pending.length, 'sent');
  lb.deafened = false;
  la.dropReply = true;
  await type(a, addLine('p0', 'x'.repeat(6000)));
  await until(() => /missed/.test(seen(b)) && /xxxx/.test(seen(b)), 'Ben has both');
  await a.refresh();
  await until(() => !a.pending.length, 'sent again');
  assert.equal(seen(a)[0][2].match(/x{6000}/g).length, 1);
  assert.deepEqual(seen(a), seen(b));
  await done();
});

test('a long history is packed without losing anything', async () => {
  const { s, a, b, done } = await pair();
  for (let i = 0; i < 310; i++) a.line.write(toText(Y.encodeStateAsUpdate(new Y.Doc())));
  await a.refresh();
  await a.refresh();
  assert.ok(s.packed > 300 && s.rows.length < 20, `${s.packed} ${s.rows.length}`);
  const c = new Room(s.line(), drawer(), () => {});
  await c.open();
  assert.deepEqual(seen(c), seen(a));
  await c.close();
  await b.refresh();
  assert.deepEqual(seen(b), seen(a));
  await done();
});

test('what Papyr couldn’t have written is taken out', async () => {
  const { s, a, b, done } = await pair();
  const evil = '1;position:fixed;background:url(https://evil.example)';
  const bad = new Y.Doc();
  Y.applyUpdate(bad, Y.encodeStateAsUpdate(a.doc));
  const before = Y.encodeStateVector(bad);
  const p = new Y.XmlElement('paragraph');
  const words = new Y.XmlText();
  words.applyDelta([{ insert: 'kept', attributes: { textStyle: { color: evil }, link: { href: 'javascript:1' }, bold: {} } }, { insert: { image: evil } }, { insert: ' too' }]);
  p.setAttribute('spacing', evil);
  p.insert(0, [words]);
  bodyOf(bad, 'p0').insert(0, [p, new Y.XmlElement('iframe'), new Y.XmlElement('picture')]);
  const line = s.line();
  await line.write('!!!not a change');
  await line.write(toText(Y.encodeStateAsUpdate(bad, before)));
  await until(() => /kept/.test(seen(b)), 'it arrives');
  const raw = bodyOf(b.doc, 'p0').toJSON() + JSON.stringify(bodyOf(b.doc, 'p0').get(0).get(0).toDelta());
  assert.doesNotMatch(raw, /evil|javascript|iframe/);
  assert.match(seen(b)[0][2], /"kept","marks"|"bold"/);
  await done();
});

test('when the journal is taken offline, the writing stays', async () => {
  const { s, a, b, done } = await pair();
  s.gone = true;
  await b.refresh();
  assert.equal(b.view.state, 'ended');
  assert.match(seen(b)[0][2], /Hello/);
  await done();
});

test('a new title and a new cover meet, and a photo under a painting stays private', () => {
  const [a, b] = [new Y.Doc(), new Y.Doc()];
  fill(a, BOOK);
  const send = (from, to) => Y.applyUpdate(to, Y.encodeStateAsUpdate(from));
  assert.equal(lookOfRoom(b), null);
  send(a, b);
  const quiet = Y.encodeStateVector(a);
  dress(a, BOOK);
  assert.deepEqual(Y.encodeStateVector(a), quiet, 'nothing new, nothing sent');
  dress(a, { ...BOOK, title: 'Ours' });
  dress(b, { ...BOOK, cloth: '#7E2A4B', cover: { ...BOOK.cover, art: 'wave', photo: { ...BOOK.cover.photo, id: 'hidden' } } });
  send(a, b); send(b, a);
  assert.deepEqual(lookOfRoom(a), lookOfRoom(b));
  const { title, cloth, cover } = lookOfRoom(a);
  assert.deepEqual([title, cloth, cover.art, cover.photo], ['Ours', '#7E2A4B', 'wave', undefined]);
  assert.doesNotMatch(Buffer.from(Y.encodeStateAsUpdate(a)).toString('latin1'), /hidden/);
  dress(a, { title: 'Ours', cloth: '#7E2A4B', ink: '#FFFFFF' });
  assert.equal(lookOfRoom(a).cover, undefined);
});

test('pictures from others get a place on the page, and what’s here is kept', () => {
  const doc = new Y.Doc();
  fill(doc, BOOK);
  const theirs = readPages(doc, []);
  assert.deepEqual(theirs[0].media, [{ id: 'm1', kind: 'photo', uri: '', width: 2000, height: 1000 }]);
  const arrived = theirs.map((p) => ({ ...p, media: p.media.map((m) => ({ ...m, uri: 'blob:1', theirs: true })) }));
  assert.equal(readPages(doc, arrived), arrived);
  // Taken off the page, it stays in case of undo. Put on another, it's found.
  const picture = bodyOf(doc, 'p0').get(1).clone();
  bodyOf(doc, 'p0').delete(1, 1);
  bodyOf(doc, 'n1').insert(0, [picture]);
  const moved = readPages(doc, arrived);
  assert.deepEqual([moved[0].media[0].uri, moved[1].media[0].uri], ['blob:1', 'blob:1']);
  assert.equal(markOf(doc, 'm1'), undefined);
  setMark(doc, 'm1', 'jpg');
  assert.equal(markOf(doc, 'm1'), 'jpg');
  doc.getMap('files').set('m1', '../../evil');
  assert.equal(markOf(doc, 'm1'), undefined);
});
