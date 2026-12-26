/** Whether what's logged in a template's journal is counted, kept and copied as it should be. Run with: npm test */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as Y from 'yjs';

import './resolve-ts.mjs';
const { cleanDoc } = await import('../src/lib/clean.ts');
const { withBlankEnd } = await import('../src/lib/migrate.ts');
const { isBlank } = await import('../src/lib/model.ts');
const { guessLanguage, pieces } = await import('../src/lib/paint-code.ts');
const { fill, readPages } = await import('../src/lib/room-doc.ts');
const { TEMPLATES } = await import('../src/lib/templates.ts');
const { PROGRAMS } = await import('../src/lib/programs.ts');
const { calendarCounts, draw, isLifts, isPlan, isTimed, lastTime, linesOf, logsIn, loggedAmount, monthDays, nextDay, paceOf, planIn, settled, setOut, setsText, typedAmount, weeksOf } = await import('../src/lib/trackers.ts');

const doc = (...content) => ({ type: 'doc', content });
const page = (id, ...content) => ({ id, createdAt: new Date(2026, 8, 1).getTime(), title: '', media: [], doc: doc(...content) });
const lift = (name, ...sets) => ({ name, sets: sets.map(([w, r]) => ({ w, r })) });
const workout = (day, unit, ...lifts) => ({ type: 'workout', attrs: { day, unit, lifts: JSON.stringify(lifts) } });
const run = (day, unit, distance, seconds) => ({ type: 'run', attrs: { day, unit, distance, seconds, effort: null } });
const calendar = (sport) => ({ type: 'calendar', attrs: { sport, tally: null } });

const GYM = [
  page('front', calendar('gym')),
  page('b', workout('2026-09-09', 'kg', lift('Squat', ['70', '5'], ['72.5', '5']))),
  page('a', workout('2026-09-02', 'lb', lift('Squat', ['100', '8']), lift('Pull-up', ['', '9']))),
];

test('every template starts out blank, and only grows once its page is filled in', () => {
  for (const t of TEMPLATES) {
    const first = t.first.map((p, i) => ({ id: `f${i}`, createdAt: 1, media: [], ...p, printed: p.title }));
    const pages = withBlankEnd(first, t.id);
    assert.equal(pages.length, t.first.length + 1, t.id);
    assert.ok(pages.every(isBlank), t.id);
    assert.equal(withBlankEnd(pages, t.id), pages);
    // What it prints is let through by the checks on copies, unchanged.
    for (const p of pages) assert.deepEqual(cleanDoc(p.doc), p.doc, t.id);
  }
});

test('the next page keeps to the units used last', () => {
  const next = withBlankEnd([...GYM.slice(0, 1), GYM[2]], 'gym-progress').at(-1);
  assert.equal(next.doc.content[0].attrs.unit, 'lb');
  assert.equal(next.doc.content[0].attrs.lifts, '[]');
  assert.ok(next.spare);
});

test('workouts are read in the order of their days', () => {
  const logs = logsIn(GYM, 'gym');
  assert.deepEqual(logs.map((l) => l.page), ['a', 'b']);
  assert.equal(lastTime(logs, 'Squat', 'b', '2026-09-09'), '100 × 8 lb');
  assert.equal(lastTime(logs, 'Squat', 'a', '2026-09-02'), '');
  assert.deepEqual(linesOf(logs, 'gym'), ['2 workouts logged', 'Squat: 45.4 to 72.5 kg']);
  assert.equal(setsText([{ w: '', r: '9' }, { w: '', r: '' }], 'kg'), '9 reps');
});

test('runs add up across kilometres and miles', () => {
  const pages = [page('x', run('2026-09-07', 'mi', '1', 600)), page('y', run('2026-09-14', 'km', '5', 1500)), page('z', run(null, 'km', '', 0))];
  const logs = logsIn(pages, 'run');
  assert.equal(logs.length, 2);
  assert.deepEqual(linesOf(logs, 'run'), ['2 runs, 6.6 km in all', 'Longest: 5 km', 'Fastest pace: 5:00 per km']);
  const weeks = weeksOf([{ day: '2026-09-13', distance: 3 }, { day: '2026-09-14', distance: 5 }], new Date(2026, 8, 16), 2);
  assert.deepEqual(weeks, [{ from: '2026-09-07', distance: 3 }, { from: '2026-09-14', distance: 5 }]);
  assert.equal(paceOf(5.2, 1710), '5:29');
  assert.equal(monthDays(2026, 8).indexOf('2026-09-01'), 1);
});

test('a copy’s calendar shows only the pages that are in it', () => {
  assert.ok(calendarCounts(GYM[0], GYM));
  assert.ok(!calendarCounts(GYM[0], GYM.slice(0, 1)));
  const [made] = settled(GYM[0].doc.content, [GYM[0], GYM[1]]);
  assert.deepEqual(JSON.parse(made.attrs.tally).days, ['2026-09-09']);
  assert.deepEqual(cleanDoc(doc(made)), doc(made));
  assert.deepEqual(settled([workout(null, 'kg'), { type: 'slot', attrs: { text: 'Add' } }, { type: 'paragraph' }], []), [{ type: 'paragraph' }]);
});

test('nothing but what Papyr writes gets into a tracker', () => {
  assert.ok(isLifts(JSON.stringify([lift('Squat', ['60.5', '8'])])));
  for (const bad of ['', '{', '{}', '[{"name":"x"}]', JSON.stringify([lift('x', ['1e9', '1'])]), JSON.stringify([{ ...lift('x'), html: '<img>' }]), JSON.stringify([lift('x'.repeat(81))])]) assert.ok(!isLifts(bad), bad);
  const made = cleanDoc(doc({ type: 'run', attrs: { day: '2026-99-99', unit: 'url(x)', distance: '<b>', seconds: 'x', effort: 'evil' } }, { type: 'codeCard', attrs: { code: 5, language: 'evil', onclick: 'x' } }));
  assert.deepEqual(made, doc({ type: 'run', attrs: {} }, { type: 'codeCard', attrs: {} }));
  assert.equal(typedAmount('62,5'), '62.5');
  assert.equal(typedAmount('-1'), null);
});

test('logs come through a journal written with others', () => {
  const room = new Y.Doc();
  fill(room, { id: 'g', title: 'Gym', cloth: '#20242E', ink: '#F6F1E4', createdAt: 1, pages: GYM });
  const back = readPages(room, []);
  assert.deepEqual(logsIn(back, 'gym').map((l) => l.page), ['a', 'b']);
});

test('painted code is the same code', () => {
  const code = 'import random\n# pick\nx = random.randint(1, 100)\nprint(f"héllo \\" {x}")  # 日本\n"""open';
  for (const language of ['python', 'javascript', 'html', 'css', 'sql', 'shell', 'text', 'constructor']) assert.equal(pieces(code, language).map(([, t]) => t).join(''), code, language);
  const python = pieces('import random\nx = random.randint(1)', 'python');
  assert.deepEqual(python.slice(0, 3), [['k', 'import'], ['', ' '], ['n', 'random']]);
  assert.ok(python.some(([k, t]) => k === '' && t.startsWith('randint')));
  assert.equal(guessLanguage('import random\n\nwhile True:\n    pass'), 'python');
  assert.equal(guessLanguage('const a = 1;'), 'javascript');
  assert.equal(guessLanguage('{"a": 1}'), 'json');
  assert.equal(guessLanguage('hello there'), undefined);
});

const planOf = ({ name, days }) => ({ name, days });
const following = (p) => ({ type: 'calendar', attrs: { sport: 'gym', tally: null, plan: JSON.stringify(planOf(p)) } });
const PPL = PROGRAMS.find((p) => p.name === 'Push Pull Legs');
const trained = (day, part, w = '60', r = '8') => ({ type: 'workout', attrs: { day, unit: 'kg', part: part.name, lifts: JSON.stringify(setOut(part).map((l, i) => (i ? l : { ...l, sets: [{ w, r }] }))) } });

test('every program is whole, and asks only for exercises that are in the list', () => {
  const known = new Map(JSON.parse(readFileSync(new URL('../src/lib/exercises.json', import.meta.url), 'utf8')).map(([name, , gear]) => [name, gear]));
  for (const p of PROGRAMS) {
    assert.ok(isPlan(JSON.stringify(planOf(p))), p.name);
    assert.equal(new Set(p.days.map((d) => d.name)).size, p.days.length, p.name);
    for (const d of p.days) {
      assert.ok(d.lifts.length >= 5, `${p.name}, ${d.name}`);
      assert.equal(new Set(d.lifts.map((l) => l.name)).size, d.lifts.length, `${p.name}, ${d.name}`);
      assert.ok(isLifts(JSON.stringify(setOut(d))));
      for (const l of d.lifts) assert.ok(p.place === 'home' ? known.get(l.name) === 'body weight' : known.has(l.name), `${p.name}: ${l.name}`);
    }
  }
  for (const name of ['Push Pull Legs', 'Bro Split', 'Upper Lower', 'Anterior Posterior']) assert.ok(PROGRAMS.some((p) => p.place === 'gym' && p.name === name), name);
});

test('a day set out from a program isn’t a workout until something is written on it', () => {
  const waiting = { type: 'workout', attrs: { day: null, unit: 'kg', part: 'Push', lifts: JSON.stringify(setOut(PPL.days[0])) } };
  assert.equal(logsIn([page('w', waiting)], 'gym').length, 0);
  assert.equal(loggedAmount(waiting), 0);
  assert.deepEqual(settled([waiting], []), []);
  const done = trained('2026-09-02', PPL.days[0]);
  assert.equal(logsIn([page('w', done)], 'gym').length, 1);
  // Only what was done is in a copy.
  assert.equal(draw(done, () => []).filter((d) => d[1].class === 'bk-done').length, 1);
  assert.deepEqual(cleanDoc(doc(done)), doc(done));
  assert.ok(isTimed('30–60 sec') && isTimed('45s') && !isTimed('8–12') && !isTimed(undefined));
  assert.equal(setsText([{ w: '', r: '45' }], 'kg', '30–60 sec'), '45 sec');
});

test('the program goes round, stays with its journal, and is left out of copies', () => {
  const front = { ...page('front', following(PPL)), title: 'Training calendar', printed: 'Training calendar' };
  const plan = planIn([front]);
  assert.deepEqual(plan, planOf(PPL));
  const [push, pull, legs] = PPL.days;
  assert.equal(nextDay(plan, [], 'x'), 0);
  assert.equal(nextDay(plan, logsIn([page('a', trained('2026-09-01', push))], 'gym'), 'x'), 1);
  assert.equal(nextDay(plan, logsIn([page('a', trained('2026-09-01', pull)), page('b', trained('2026-09-02', legs))], 'gym'), 'x'), 0);
  const room = new Y.Doc();
  fill(room, { id: 'g', title: 'Gym', cloth: '#20242E', ink: '#F6F1E4', createdAt: 1, pages: [front] });
  assert.deepEqual(planIn(readPages(room, [])), plan);
  assert.deepEqual(cleanDoc(front.doc), front.doc);
  assert.equal(settled(front.doc.content, [front, page('a', trained('2026-09-01', push))])[0].attrs.plan, null);
  for (const bad of ['{}', '[]', JSON.stringify({ name: 'x', days: [{ name: 'd', lifts: [{ name: 'x', sets: 1e9, goal: '' }] }] }), JSON.stringify({ ...planOf(PPL), html: 'x' })]) assert.ok(!isPlan(bad), bad);
});
