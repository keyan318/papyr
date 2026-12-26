/**
 * What can be logged on a page besides writing: workouts, runs, code, and the calendar that gathers them up.
 * Each is one node of the page's document, so it's saved, shared, backed up and written together like everything else there.
 * Types are the only imports, so the tests and the book's web view can both use this.
 */
import type { DocNode, Page } from './model';

export type WeightUnit = 'kg' | 'lb';
export type FarUnit = 'km' | 'mi';
/** Kept as they were typed, so "62." isn't rubbed out on its way to "62.5". */
export type WorkSet = { w: string; r: string };
/** `goal` is what a program asks of each set, such as "8–12" or "30 sec". Only what came from a program has one. */
export type Lift = { name: string; sets: WorkSet[]; goal?: string };
/** A program to train by, as it's kept on the calendar: its days in order, and what's done on each. */
export type PlanLift = { name: string; sets: number; goal: string };
export type PlanDay = { name: string; lifts: PlanLift[] };
export type Plan = { name: string; days: PlanDay[] };
export type Sport = 'gym' | 'run';
/** What a calendar shows once it's in a copy, away from the pages it was counted from. */
export type Tally = { days: string[]; lines: string[] };

/** What each kind of node starts out with. */
export const BLANK = {
  workout: { day: null, unit: 'kg', lifts: '[]', part: null },
  run: { day: null, unit: 'km', distance: '', seconds: 0, effort: null },
  calendar: { sport: 'gym', tally: null, plan: null },
  codeCard: { code: '', language: 'python' },
  slot: { text: '' },
} as const;
export type Tracker = keyof typeof BLANK;
export const isTracker = (type: unknown): type is Tracker => typeof type === 'string' && Object.hasOwn(BLANK, type);

export const EFFORTS = ['Easy', 'Steady', 'Hard', 'Race'];
export const LONGEST_CODE = 50_000;
export const MOST_LIFTS = 60;
export const MOST_SETS = 40;
export const MOST_DAYS = 14;

/* ---- Checks. clean.ts uses these on whatever comes from outside. ---- */

export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
export const isAmount = (v: unknown): v is string => typeof v === 'string' && /^(\d{1,4}(\.\d{0,2})?)?$/.test(v);

function read(text: unknown): unknown {
  if (typeof text !== 'string' || text.length > 100_000) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
const isShort = (v: unknown, most: number) => typeof v === 'string' && v.length <= most;
const onlyHas = (v: unknown, keys: string[]): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));

export function isLifts(text: unknown): boolean {
  const lifts = read(text);
  return (
    Array.isArray(lifts) &&
    lifts.length <= MOST_LIFTS &&
    lifts.every((l) => (onlyHas(l, ['name', 'sets']) || (onlyHas(l, ['name', 'sets', 'goal']) && isShort(l.goal, 12))) && isShort(l.name, 80) && Array.isArray(l.sets) && l.sets.length <= MOST_SETS && l.sets.every((s) => onlyHas(s, ['w', 'r']) && isAmount(s.w) && isAmount(s.r)))
  );
}
export function isPlan(text: unknown): boolean {
  const p = read(text);
  const isPlanLift = (l: unknown) => onlyHas(l, ['name', 'sets', 'goal']) && isShort(l.name, 80) && Number.isInteger(l.sets) && Number(l.sets) >= 0 && Number(l.sets) <= MOST_SETS && isShort(l.goal, 12);
  return onlyHas(p, ['name', 'days']) && isShort(p.name, 60) && Array.isArray(p.days) && p.days.length <= MOST_DAYS && p.days.every((d) => onlyHas(d, ['name', 'lifts']) && isShort(d.name, 40) && Array.isArray(d.lifts) && d.lifts.length <= MOST_LIFTS && d.lifts.every(isPlanLift));
}
export function isTally(text: unknown): boolean {
  const t = read(text);
  return onlyHas(t, ['days', 'lines']) && Array.isArray(t.days) && t.days.length <= 5000 && t.days.every(isDay) && Array.isArray(t.lines) && t.lines.length <= 20 && t.lines.every((l) => isShort(l, 200));
}

export const liftsOf = (text: unknown): Lift[] => (isLifts(text) ? (read(text) as Lift[]) : []);
export const planOf = (text: unknown): Plan | null => (isPlan(text) ? (read(text) as Plan) : null);
const tallyOf = (text: unknown): Tally => (isTally(text) ? (read(text) as Tally) : { days: [], lines: [] });

/** What a program put on the page isn't done until something is written beside it. What the reader added themselves is. */
export const isDone = (l: Lift) => l.goal === undefined || l.sets.some((s) => s.w || s.r);
const doneIn = (n: DocNode) => liftsOf(n.attrs?.lifts).filter(isDone);

/** Whether the reader has put anything into it. A calendar only ever counts what's on other pages. */
export function isLogged(n: DocNode): boolean {
  const a = n.attrs ?? {};
  if (n.type === 'workout') return doneIn(n).length > 0;
  if (n.type === 'run') return Number(a.distance) > 0 || Number(a.seconds) > 0;
  return n.type === 'codeCard' && typeof a.code === 'string' && !!a.code.trim();
}

/** How much of the reader's own is in it, as streak.ts counts it. */
export function loggedAmount(n: DocNode): number {
  const a = n.attrs ?? {};
  if (n.type === 'codeCard') return String(a.code ?? '').length;
  if (n.type === 'workout') return doneIn(n).reduce((sum, l) => sum + 1 + l.sets.reduce((m, s) => m + s.w.length + s.r.length, 0), 0);
  if (n.type === 'run') return String(a.distance ?? '').length + (a.seconds ? String(a.seconds).length : 0);
  return 0;
}

/* ---- Days, amounts and times ---- */

const two = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (day: string) => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
export const dayName = (day: string) => dateOf(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const monthName = (d: Date) => d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
/** The days of a month as a calendar sets them, weeks beginning on Monday, with nulls before the first. */
export function monthDays(year: number, month: number): (string | null)[] {
  const before = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return [...Array.from({ length: before }, () => null), ...Array.from({ length: days }, (_, i) => dayOf(new Date(year, month, i + 1)))];
}

/** What someone has typed, as an amount, or null if it can't be one. */
export function typedAmount(text: string): string | null {
  const plain = text.replace(',', '.').trim();
  return isAmount(plain) ? plain : null;
}
const short = (n: number) => String(Math.round(n * 10) / 10);
export function clock(seconds: number) {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
export const paceOf = (distance: number, seconds: number) => (distance > 0 && seconds > 0 ? clock(seconds / distance) : '');
const KM = 1.609344;
const POUND = 0.45359237;
const inFar = (n: number, from: FarUnit, to: FarUnit) => (from === to ? n : from === 'mi' ? n * KM : n / KM);
const inWeight = (n: number, from: WeightUnit, to: WeightUnit) => (from === to ? n : from === 'lb' ? n * POUND : n / POUND);

/** Whether a set is counted in seconds instead of repetitions. */
export const isTimed = (goal?: string) => !!goal && /\d\s*s(ec)?/i.test(goal);
/** "60 × 8, 60 × 8, 65 × 6 kg", or "12, 10 reps" with no weight on. */
export function setsText(sets: WorkSet[], unit: string, goal?: string) {
  const done = sets.filter((s) => s.w || s.r);
  const weighed = done.some((s) => s.w);
  const each = done.map((s) => (s.w && s.r ? `${s.w} × ${s.r}` : s.w || s.r));
  return each.length ? `${each.join(', ')} ${weighed ? unit : isTimed(goal) ? 'sec' : 'reps'}` : '';
}

/* ---- Everything logged in a journal ---- */

export type Log = { page: string; day: string; node: DocNode };
/** Each workout or run in these pages, oldest first. */
export function logsIn(pages: Page[], sport: Sport): Log[] {
  const type = sport === 'gym' ? 'workout' : 'run';
  const logs = pages.flatMap((p) => (p.doc?.content ?? []).filter((n) => n.type === type && isLogged(n)).map((node) => ({ page: p.id, day: isDay(node.attrs?.day) ? node.attrs.day : dayOf(new Date(p.createdAt)), node })));
  return logs.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

const heaviest = (l: Lift) => l.sets.reduce((most, s) => Math.max(most, Number(s.w) || 0), 0);
/** The last time this exercise was done, on a page other than this one and no later than this day. */
export function lastDone(logs: Log[], name: string, page: string, day: string) {
  for (const log of logs.filter((l) => l.page !== page && l.day <= day).reverse()) {
    const lift = liftsOf(log.node.attrs?.lifts).find((l) => l.name === name);
    const unit = String(log.node.attrs?.unit);
    const text = lift && setsText(lift.sets, unit, lift.goal);
    if (text) return { text, unit, sets: lift.sets.filter((s) => s.w || s.r) };
  }
  return null;
}
export const lastTime = (logs: Log[], name: string, page: string, day: string) => lastDone(logs, name, page, day)?.text ?? '';

/** The program a journal is following, which its calendar keeps. */
export function planIn(pages: Page[]) {
  const calendar = pages.flatMap((p) => p.doc?.content ?? []).find((n) => n.type === 'calendar' && n.attrs?.sport === 'gym');
  return planOf(calendar?.attrs?.plan);
}
/** Which of its days comes next: the one after the last that was trained, going round again at the end. */
export function nextDay(plan: Plan, logs: Log[], page: string) {
  const at = logs.filter((l) => l.page !== page).map((l) => plan.days.findIndex((d) => d.name === l.node.attrs?.part)).findLast((i) => i >= 0);
  return at === undefined ? 0 : (at + 1) % plan.days.length;
}
/** A day of a program, set out to be filled in. */
export const setOut = (day: PlanDay): Lift[] => day.lifts.map((l) => ({ name: l.name, goal: l.goal, sets: Array.from({ length: Math.max(1, l.sets) }, () => ({ w: '', r: '' })) }));

export type Progress = { name: string; first: number; best: number; times: number };
/** How the exercises done most often have grown: the first day's heaviest set, and the heaviest ever. */
export function progressOf(logs: Log[], unit: WeightUnit): Progress[] {
  const found = new Map<string, Progress>();
  for (const { node } of logs) {
    for (const lift of liftsOf(node.attrs?.lifts)) {
      const most = inWeight(heaviest(lift), node.attrs?.unit, unit);
      if (!most) continue;
      const was = found.get(lift.name);
      if (was) Object.assign(was, { best: Math.max(was.best, most), times: was.times + 1 });
      else found.set(lift.name, { name: lift.name, first: most, best: most, times: 1 });
    }
  }
  return [...found.values()].sort((a, b) => b.times - a.times);
}

export function runsIn(logs: Log[]) {
  const unit: FarUnit = logs.at(-1)?.node.attrs?.unit === 'mi' ? 'mi' : 'km';
  const runs = logs.map(({ day, node }) => ({ day, distance: inFar(Number(node.attrs?.distance) || 0, node.attrs?.unit, unit), seconds: Number(node.attrs?.seconds) || 0 }));
  return { unit, runs };
}
/** How far they ran in each of the last weeks, ending with this one. Weeks begin on Monday. */
export function weeksOf(runs: { day: string; distance: number }[], today: Date, count = 8) {
  const monday = (back: number) => dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) - back * 7));
  return Array.from({ length: count }, (_, i) => {
    const [from, to] = [monday(count - 1 - i), monday(count - 2 - i)];
    return { from, distance: runs.filter((r) => r.day >= from && r.day < to).reduce((sum, r) => sum + r.distance, 0) };
  });
}

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** What a calendar says beneath its days. */
export function linesOf(logs: Log[], sport: Sport): string[] {
  if (!logs.length) return [];
  if (sport === 'gym') {
    const unit: WeightUnit = logs.at(-1)?.node.attrs?.unit === 'lb' ? 'lb' : 'kg';
    const grown = progressOf(logs, unit).slice(0, 4);
    return [`${many(logs.length, 'workout')} logged`, ...grown.map((p) => (p.best > p.first ? `${p.name}: ${short(p.first)} to ${short(p.best)} ${unit}` : `${p.name}: ${short(p.best)} ${unit}`))];
  }
  const { unit, runs } = runsIn(logs);
  const paces = runs.filter((r) => r.distance >= 1 && r.seconds).map((r) => r.seconds / r.distance);
  const longest = Math.max(...runs.map((r) => r.distance));
  return [
    `${many(runs.length, 'run')}, ${short(runs.reduce((sum, r) => sum + r.distance, 0))} ${unit} in all`,
    ...(longest > 0 ? [`Longest: ${short(longest)} ${unit}`] : []),
    ...(paces.length ? [`Fastest pace: ${clock(Math.min(...paces))} per ${unit}`] : []),
  ];
}

const calendarIn = (p: Page) => p.doc?.content?.find((n) => n.type === 'calendar');
export const hasCalendar = (p: Page) => !!calendarIn(p);
/** A page with a calendar on it is worth sharing once there's something for the calendar to show. */
export function calendarCounts(p: Page, pages: Page[]) {
  const calendar = calendarIn(p);
  return !!calendar && logsIn(pages, calendar.attrs?.sport).length > 0;
}
/** For a copy: takes out logs left empty, and has each calendar remember only what's on the pages being copied. */
export function settled(nodes: DocNode[], pages: Page[]): DocNode[] {
  return nodes.flatMap((n) => {
    if (n.type !== 'calendar') return isTracker(n.type) && !isLogged(n) ? [] : [n];
    const logs = logsIn(pages, n.attrs?.sport);
    if (!logs.length) return [];
    const tally: Tally = { days: [...new Set(logs.map((l) => l.day))].slice(-5000), lines: linesOf(logs, n.attrs?.sport).map((l) => l.slice(0, 200)) };
    return [{ ...n, attrs: { ...n.attrs, plan: null, tally: JSON.stringify(tally) } }];
  });
}

/** Its words alone, for searching and for a glimpse of the page. */
export function trackerText(n: DocNode): string {
  const a = n.attrs ?? {};
  if (!isLogged(n)) return '';
  if (n.type === 'workout') return doneIn(n).map((l) => `${l.name} ${setsText(l.sets, a.unit, l.goal)}`.trim()).join(', ');
  if (n.type === 'run') return runStats(a).map(([value, what]) => `${value} ${what}`).join(', ');
  return String(a.code);
}
function runStats(a: Record<string, any>): [string, string][] {
  const distance = Number(a.distance) || 0;
  const pace = paceOf(distance, Number(a.seconds));
  return [
    ...(distance ? [[`${a.distance}`, a.unit] as [string, string]] : []),
    ...(a.seconds ? [[clock(a.seconds), 'time'] as [string, string]] : []),
    ...(pace ? [[pace, `per ${a.unit}`] as [string, string]] : []),
    ...(EFFORTS.includes(a.effort) ? [[a.effort, 'effort'] as [string, string]] : []),
  ];
}

/* ---- How each is drawn where it can't be changed: a shared copy, or a PDF ---- */

/** An element as [name, attributes, ...what's in it], which is also how the editor takes them. */
export type Drawn = string | [string, Record<string, string>, ...Drawn[]];

const box = (name: string, ...inside: Drawn[]): Drawn => ['div', { class: name }, ...inside];
/** The most months a copy shows, latest last. */
const MONTHS = 4;

export function draw(n: DocNode, paint: (code: string, language: string) => Drawn[]): Drawn[] {
  const a = n.attrs ?? {};
  const day = isDay(a.day) ? [box('bk-log-day', dayName(a.day))] : [];
  if (n.type === 'workout') return [...day, ...(a.part ? [box('bk-part', String(a.part))] : []), ...doneIn(n).map((l) => box('bk-done', ['strong', {}, l.name], ['span', {}, setsText(l.sets, a.unit, l.goal) || 'Done']))];
  if (n.type === 'run') return [...day, box('bk-stats', ...runStats(a).map(([value, what]) => box('bk-stat', ['strong', {}, value], ['span', {}, what])))];
  if (n.type === 'codeCard') return [box('bk-code-top', ['span', { class: 'bk-code-mark' }, '</>'], languageName(a.language)), ['pre', {}, ...paint(String(a.code ?? ''), String(a.language))]];
  if (n.type === 'calendar') {
    const { days, lines } = tallyOf(a.tally);
    const logged = new Set(days);
    const months = [...new Set(days.map((d) => d.slice(0, 7)))].sort().slice(-MONTHS);
    return [
      box('bk-months', ...months.map((m) => {
        const first = dateOf(`${m}-01`);
        return box('bk-month', box('bk-month-name', monthName(first)), box('bk-days', ...monthDays(first.getFullYear(), first.getMonth()).map((d): Drawn => ['span', { class: d && logged.has(d) ? 'is-logged' : '' }, d ? String(Number(d.slice(8))) : ''])));
      })),
      ...lines.map((l) => box('bk-line', l)),
    ];
  }
  return [];
}
export const classOf = (type: Tracker) => (type === 'codeCard' ? 'bk-code' : `bk-log is-${type}`);

export const LANGUAGES: [id: string, name: string][] = [
  ['python', 'Python'],
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['java', 'Java'],
  ['c', 'C'],
  ['cpp', 'C++'],
  ['csharp', 'C#'],
  ['go', 'Go'],
  ['rust', 'Rust'],
  ['swift', 'Swift'],
  ['kotlin', 'Kotlin'],
  ['php', 'PHP'],
  ['ruby', 'Ruby'],
  ['sql', 'SQL'],
  ['shell', 'Shell'],
  ['json', 'JSON'],
  ['text', 'Plain text'],
];
export const languageName = (id: unknown) => LANGUAGES.find(([l]) => l === id)?.[1] ?? 'Code';
