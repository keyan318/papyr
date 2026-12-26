/**
 * Keeps this device's journals in step with the ones saved to the account. It knows nothing of where either is kept, so it can be tested alone.
 *
 * An item (a journal, or the library's shelves and name) is a set of parts: a title, a cover, each page. For every item it remembers what each
 * part was when this device and the account last agreed, so it can tell which side has changed one since. Only a page changed on both sides
 * needs care, and then both are kept.
 */
export type Item = { parts: Record<string, unknown>; /** The ids of its pages or shelves, in order. */ order: string[] };
/** `item` is null once it has been deleted, and left out if this version of Papyr can't read it. */
export type Row = { id: string; version: number; item?: Item | null };
export type Base = { sums: Record<string, string>; order: string[] };
type Known = { version: number; base: Base; /** What was last sent, in case the answer never came. */ sent?: Base; /** Deleted, here or there. */ dead?: true };
export type State = { cursor: number; known: Record<string, Known> };

export type Here = {
  ids(): string[];
  item(id: string): Item | undefined;
  /** Whether this device's copy is already the account's, rather than something new to it. */
  tagged(id: string): boolean;
  tag(id: string): void;
  put(id: string, item: Item): void;
  remove(id: string): void;
  /** Told what's coming before it's put together with what's here. */
  meet(id: string, coming: Item, base: Base): void;
  /** What the reader has deleted, and the account hasn't heard of yet. */
  gone(): string[];
  buried(id: string): Promise<void>;
  /** Makes sure everything here is written down. Rejects if it can't be. */
  settle(): Promise<void>;
  keep(state: State): Promise<void>;
};
export type There = {
  read(after: number): Promise<Row[]>;
  save(id: string, base: number, item: Item | null): Promise<{ version: number } | { conflict: Row }>;
};
/** The account can't take this, however often it's tried. */
export class Refused extends Error {}

export const PAGE = 'page:';
const NOTHING: Base = { sums: {}, order: [] };

/** The same text for the same content, whatever order its fields come in: the server doesn't keep that. */
function spell(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(spell).join()}]`;
  if (v && typeof v === 'object')
    return `{${Object.entries(v)
      .filter(([, x]) => x !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, x]) => `${JSON.stringify(k)}:${spell(x)}`)
      .join()}}`;
  return JSON.stringify(v) ?? 'null';
}
const sums = new WeakMap<object, string>();
/** A short stand-in for a part's content (cyrb53, with its length). */
export function sum(v: unknown): string {
  const have = typeof v === 'object' && v && sums.get(v);
  if (have) return have;
  const s = spell(v);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  const made = `${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}-${s.length.toString(36)}`;
  if (typeof v === 'object' && v) sums.set(v, made);
  return made;
}
const bases = new WeakMap<Item, Base>();
/** Items are never changed once made, only replaced, so each is only worked out once. */
export function baseOf(item: Item): Base {
  let made = bases.get(item);
  if (!made) {
    made = { sums: Object.fromEntries(Object.entries(item.parts).filter(([, v]) => v !== undefined).map(([k, v]) => [k, sum(v)])), order: item.order };
    bases.set(item, made);
  }
  return made;
}
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export const same = (a: Base, b: Base) => {
  const keys = Object.keys(a.sums);
  return keys.length === Object.keys(b.sums).length && keys.every((k) => a.sums[k] === b.sums[k]) && sameList(a.order, b.order);
};

type PageLike = { id: string; title?: string };
/** `blank` says whether a page has nothing of the reader's own on it. */
export function merge(base: Base, mine: Item, theirs: Item, blank: (page: unknown) => boolean): Item {
  const m = baseOf(mine).sums;
  const t = baseOf(theirs).sums;
  const parts: Item['parts'] = {};
  const copies = new Map<string, string>();
  for (const key of new Set([...Object.keys(m), ...Object.keys(t)])) {
    const was = base.sums[key];
    let take = mine;
    if (m[key] === t[key] || t[key] === was) take = mine;
    else if (m[key] === was) take = theirs;
    // Something written wins over something taken away.
    else if (!m[key]) take = theirs;
    else if (!t[key]) take = mine;
    else if (key.startsWith(PAGE)) {
      if (blank(mine.parts[key])) take = theirs;
      else if (!blank(theirs.parts[key])) {
        const other = theirs.parts[key] as PageLike;
        const id = `${other.id.slice(0, 40)}-${t[key].split('-')[0]}`;
        parts[PAGE + id] = { ...other, id, title: `${other.title || 'Page'} (from another device)` };
        copies.set(other.id, id);
      }
      // Neither has seen the other's: what's already in the account stands.
    } else if (was === undefined) take = theirs;
    if (take.parts[key] !== undefined) parts[key] = take.parts[key];
  }

  const [lead, rest] = sameList(mine.order, base.order) ? [theirs.order, mine.order] : [mine.order, theirs.order];
  const known = new Set(Object.keys(parts).map((k) => k.slice(k.indexOf(':') + 1)));
  const order = lead.filter((id) => known.has(id));
  rest.forEach((id, i) => {
    if (!known.has(id) || order.includes(id)) return;
    const before = rest.slice(0, i).findLast((x) => order.includes(x));
    order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id);
  });
  for (const [id, copy] of copies) order.splice(order.indexOf(id) + 1, 0, copy);
  return { parts, order };
}

const TRIES = 5;

export class Saver {
  readonly state: State;
  /** What the account wouldn't take, as it was then. */
  readonly refused = new Map<string, Base>();
  private here: Here;
  private there: There;
  private blank: (page: unknown) => boolean;
  private stopped = false;

  constructor(here: Here, there: There, blank: (page: unknown) => boolean, state?: State) {
    this.here = here;
    this.there = there;
    this.blank = blank;
    this.state = state ?? { cursor: 0, known: {} };
  }

  stop() {
    this.stopped = true;
  }
  private check() {
    if (this.stopped) throw new Error('stopped');
  }

  private changed(id: string, item = this.here.item(id)): boolean {
    const known = this.state.known[id];
    if (!item || (known?.dead && this.here.tagged(id))) return false;
    const now = baseOf(item);
    const no = this.refused.get(id);
    if (no && same(no, now)) return false;
    return !known || !!known.dead || !same(known.base, now);
  }
  /** Whether anything here has still to reach the account. */
  get waiting(): boolean {
    return this.here.gone().length > 0 || this.here.ids().some((id) => this.changed(id));
  }

  /**
   * What the state says must never be ahead of what's written down here: after a crash, an old copy would look like a new change.
   * So everything here is written first.
   */
  private async keep() {
    this.check();
    await this.here.settle();
    this.check();
    await this.here.keep(this.state);
  }

  private receive({ id, version, item }: Row) {
    if (item === undefined) return;
    const { known } = this.state;
    const before = known[id];
    if (before && before.version >= version) return;
    const gone = this.here.gone().includes(id);
    const mine = gone ? undefined : this.here.item(id);
    if (!item) {
      // Written in since, here, so it's worth more than the deletion.
      const kept = mine && (!before || before.dead || !same(before.base, baseOf(mine)));
      known[id] = kept ? { version, base: NOTHING } : { version, base: NOTHING, dead: true };
      if (mine && !kept) this.here.remove(id);
      if (gone) this.here.buried(id).catch(() => {});
      return;
    }
    const theirs = baseOf(item);
    // It's what this device sent, though it never heard that it arrived.
    const base = before?.sent && same(before.sent, theirs) ? theirs : before && !before.dead ? before.base : NOTHING;
    if (mine) this.here.meet(id, item, base);
    const met = mine && this.here.item(id);
    // Changed elsewhere since it was thrown away here, so it comes back.
    if (gone) this.here.buried(id).catch(() => {});
    const next = met ? merge(base, met, item, this.blank) : item;
    if (!met || !same(baseOf(next), baseOf(met))) this.here.put(id, next);
    this.here.tag(id);
    known[id] = { version, base: theirs };
  }

  private async pull() {
    for (;;) {
      const rows = await this.there.read(this.state.cursor);
      this.check();
      if (!rows.length) return;
      rows.forEach((r) => this.receive(r));
      this.state.cursor = rows[rows.length - 1].version;
      await this.keep();
    }
  }

  private heard(version: number) {
    // The next number after the last one seen, so nothing was saved from elsewhere in between.
    if (version === this.state.cursor + 1) this.state.cursor = version;
  }

  private async push(id: string) {
    const { known } = this.state;
    for (let i = 0; i < TRIES; i++) {
      const item = this.here.item(id);
      if (!item || this.here.gone().includes(id) || !this.changed(id, item)) return;
      const sent = baseOf(item);
      try {
        const answer = await this.there.save(id, known[id]?.version ?? 0, item);
        this.check();
        if ('conflict' in answer) {
          // The account has no trace of it, so it starts afresh.
          if (!answer.conflict.version) delete known[id];
          else this.receive(answer.conflict);
          continue;
        }
        known[id] = { version: answer.version, base: sent };
        this.refused.delete(id);
        this.here.tag(id);
        this.heard(answer.version);
        return;
      } catch (e) {
        if (!(e instanceof Refused)) throw e;
        this.refused.set(id, sent);
        return;
      }
    }
  }

  private async bury(id: string) {
    const { known } = this.state;
    for (let i = 0; i < TRIES && this.here.gone().includes(id); i++) {
      const before = known[id];
      // The account never had it.
      if (!before || before.dead) return this.here.buried(id);
      const answer = await this.there.save(id, before.version, null);
      this.check();
      if ('conflict' in answer) {
        this.receive(answer.conflict);
        continue;
      }
      known[id] = { version: answer.version, base: NOTHING, dead: true };
      this.heard(answer.version);
      await this.here.buried(id);
    }
  }

  /** Brings both sides level. If it fails halfway, it can simply be run again. */
  async sync() {
    const { state, here } = this;
    // A copy that's missing here, and that nobody threw away, is fetched again. It's never taken for a deletion.
    const gone = here.gone();
    const lost = Object.keys(state.known).filter((id) => !state.known[id].dead && !gone.includes(id) && !(here.item(id) && here.tagged(id)));
    if (lost.length) {
      lost.forEach((id) => delete state.known[id]);
      state.cursor = 0;
    }
    await this.pull();
    for (const id of here.gone()) await this.bury(id);
    const ids = here.ids().filter((id) => this.changed(id));
    if (!ids.length) return gone.length ? this.keep() : undefined;
    for (const id of ids) {
      const item = here.item(id);
      if (state.known[id] && item) state.known[id].sent = baseOf(item);
    }
    await this.keep();
    try {
      for (const id of ids) await this.push(id);
    } finally {
      if (!this.stopped) await this.keep();
    }
  }
}
