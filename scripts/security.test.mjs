/** What a hostile shared journal or backup may not do. Run with: npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import './resolve-ts.mjs';
const { cleanBook, cleanDoc, cleanEdition, cleanFileType, cleanReader, cleanShelves } = await import('../src/lib/clean.ts');

const text = (t, marks) => ({ type: 'text', ...(marks && { marks }), text: t });
const doc = (...content) => ({ type: 'doc', content });
const edition = (more) => ({ title: 'A', cloth: '#24363F', ink: '#FFFFFF', author: 'B', pages: [], media: [], ...more });

const HONEST = doc(
  { type: 'prompt', attrs: { text: 'What went well?', by: 'Marcus' } },
  { type: 'paragraph', attrs: { textAlign: null, spacing: 1.15 }, content: [text('Hello '), text('you', [{ type: 'bold' }, { type: 'textStyle', attrs: { fontFamily: "'EB Garamond', Georgia, serif", fontSize: '20px', color: '#2F49A6' } }])] },
  { type: 'paragraph', attrs: { textAlign: 'center', spacing: null }, content: [text('日本語', [{ type: 'textStyle', attrs: { fontFamily: 'ヒラギノ角ゴ', fontSize: null, color: 'rgb(170, 0, 0)' } }]), { type: 'hardBreak' }] },
  { type: 'picture', attrs: { mediaId: 'mbn3k2a1x9', kind: 'photo', ratio: 0.75, size: 0.5, align: 'left' } },
  { type: 'orderedList', attrs: { start: 3, type: null }, content: [{ type: 'listItem', content: [{ type: 'paragraph', attrs: { textAlign: null, spacing: null } }] }] },
  { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph' }] }] },
);

test('honest writing comes out spelled exactly as it went in', () => {
  assert.equal(JSON.stringify(cleanDoc(HONEST)), JSON.stringify(HONEST));
  const book = { id: 'mbn3k2a1x9', title: 'Year', cloth: '#24363F', ink: '#FFFFFF', createdAt: 5, pages: [{ id: 'p1', createdAt: 5, title: '', doc: null, media: [] }, { id: 'p2', createdAt: 6, title: 'x', doc: HONEST, media: [{ id: 'm1', kind: 'video', uri: '', width: 3, height: 4 }] }], shelfId: 's1', cover: { art: 'wave', layout: 'over', face: 'young', byline: '' } };
  assert.equal(JSON.stringify(cleanBook(book)), JSON.stringify(book));
});

test('styles can’t be smuggled in', () => {
  const bad = '1;position:fixed;inset:0;background:url(https://evil.example)';
  const made = JSON.stringify(
    cleanEdition(
      edition({
        cloth: 'url(https://evil.example)',
        ink: bad,
        pages: [{ id: 'p', title: 't', createdAt: 1, doc: doc({ type: 'paragraph', attrs: { spacing: bad, textAlign: bad, onclick: 'x()' }, content: [text('x', [{ type: 'textStyle', attrs: { color: bad, fontSize: bad, fontFamily: bad } }, { type: 'link', attrs: { href: 'javascript:alert(1)' } }])] }) }],
      }),
    ),
  );
  assert.doesNotMatch(made, /evil|position|onclick|javascript/);
});

test('markup can’t stand where words should', () => {
  const evil = ['img', { src: 'x', onerror: 'alert(1)' }];
  const made = cleanDoc(doc({ type: 'prompt', attrs: { text: evil } }, { type: 'prompt', attrs: { text: 'q', by: evil } }, { type: 'text', text: evil }, { type: 'script' }, { type: 'constructor' }, { type: '__proto__' }));
  assert.deepEqual(made, doc({ type: 'prompt', attrs: { text: 'q' } }));
});

test('files can’t be fetched from elsewhere', () => {
  const made = cleanEdition(edition({ media: [{ id: 'ok', kind: 'photo', uri: 'https://evil.example', width: 1, height: 1 }, { id: '../../x', kind: 'photo' }, { id: 'y', kind: 'html' }], cover: { photo: { id: '../x', kind: 'photo' }, layout: 'x y', face: 3, byline: {} } }));
  assert.deepEqual(made.media, [{ id: 'ok', kind: 'photo', uri: '', width: 1, height: 1 }]);
  assert.deepEqual(made.cover, { layout: 'band', face: '', byline: '' });
});

test('a song is only a name and a kind Papyr knows', () => {
  const song = { id: 'mbn3k2a1x9', name: 'Our song', ext: 'mp3', uri: '' };
  assert.deepEqual(cleanEdition(edition({ song })).song, song);
  assert.equal(cleanEdition(edition({ song: { ...song, uri: 'https://evil.example/x.mp3' } })).song.uri, '');
  for (const bad of [{ ...song, id: '../x' }, { ...song, ext: 'html' }, { ...song, ext: ['mp3'] }, 'x', null]) assert.equal(cleanEdition(edition({ song: bad })).song, undefined);
});

test('nonsense is turned away instead of breaking the page', () => {
  for (const junk of [null, 1, 'x', [], {}, { pages: 'no' }]) assert.equal(cleanEdition(junk), null);
  for (const junk of [null, {}, { id: 'a', title: 'b', createdAt: 1, pages: [null] }, { id: '../a', title: 'b', createdAt: 1, pages: [] }]) assert.equal(cleanBook(junk), null);
  assert.deepEqual(cleanEdition({ title: { a: 1 }, pages: [null, {}, { id: 'p', doc: 'x' }], media: 4, cover: 5 }).pages, []);
  assert.deepEqual(cleanShelves([null, { id: 'a' }, { id: 'a', name: 'b', createdAt: 1 }]), [{ id: 'a', name: 'b', createdAt: 1 }]);
  assert.equal(cleanReader({ name: { evil: 1 }, since: 1 }).name, '');
  let deep = { type: 'paragraph' };
  for (let i = 0; i < 50000; i++) deep = { type: 'bulletList', content: [deep] };
  assert.ok(cleanDoc(doc(deep)));
});

test('only pictures, videos and songs come out of a backup', () => {
  assert.equal(cleanFileType('image/jpeg'), 'image/jpeg');
  assert.equal(cleanFileType('audio/mpeg'), 'audio/mpeg');
  assert.equal(cleanFileType('text/html'), 'application/octet-stream');
  assert.equal(cleanFileType('image/png, text/html'), 'application/octet-stream');
});
