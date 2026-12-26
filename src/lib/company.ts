/**
 * Who else is in a journal right now, and where. Everyone says where they are when they move, and now and then in between;
 * someone who hasn't been heard from for a while has gone. None of it is saved. It knows nothing of the connection, so it can be tested alone.
 */

/** A caret or selection, as places in the shared document rather than counts of letters, so it stays true while others write. */
export type Caret = { anchor: object; head: object };
export type Where = {
  /** Null on the cover. */
  page: string | null;
  caret: Caret | null;
};
export type Peer = Where & { key: string; name: string; hue: number };

/** One for each of the five people a journal can hold. White lettering can be read on all of them, and they can be seen on every page colour. */
export const HUES = ['#b23a48', '#1f7a5c', '#7a3fa0', '#a3560b', '#0f7190'];

const PAUSE = 250;
const BEAT = 20000;
/** Several beats, as browsers slow the clocks of tabs that aren't in front. */
const GONE = 75000;
/** Five people, some with Papyr open twice. */
const MOST = 12;

const whole = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0;
const idOf = (v: any) => (v && whole(v.client) && whole(v.clock) ? { client: v.client, clock: v.clock } : undefined);
/** Only what a place in a page's writing is made of. Anyone writing here could send anything. */
function placeOf(v: any): object | null {
  const type = idOf(v?.type);
  const item = idOf(v?.item);
  const tname = typeof v?.tname === 'string' && /^body:[\w-]{1,64}$/.test(v.tname) ? v.tname : undefined;
  if (!type && !item && !tname) return null;
  return { ...(type && { type }), ...(tname && { tname }), ...(item && { item }), assoc: v.assoc < 0 ? -1 : 0 };
}
function peerOf(v: any): Peer | null {
  if (typeof v?.key !== 'string' || !/^[a-z0-9]{1,32}$/.test(v.key)) return null;
  const anchor = placeOf(v.caret?.anchor);
  const head = placeOf(v.caret?.head);
  return {
    key: v.key,
    name: (typeof v.name === 'string' && v.name.trim().slice(0, 80)) || 'Someone',
    hue: whole(v.hue) ? v.hue % HUES.length : 0,
    page: typeof v.page === 'string' ? v.page.slice(0, 64) : null,
    caret: anchor && head ? { anchor, head } : null,
  };
}

export class Company {
  /** Null while there's no telling who's here. */
  view: Peer[] | null = null;

  private key = Math.random().toString(36).slice(2, 12);
  private me: { name: string; hue: number } | undefined;
  private where: Where | undefined;
  private said = '';
  /** Whether those already here still have to be asked where they are. */
  private asking = false;
  private joinedIn = false;
  private seen = new Map<string, number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private beat: ReturnType<typeof setInterval>;
  private send: (message: object) => void;
  private changed: () => void;

  constructor(send: (message: object) => void, changed: () => void) {
    this.send = send;
    this.changed = changed;
    this.beat = setInterval(() => {
      this.say();
      this.forget();
    }, BEAT);
  }

  /** Who this is, once the server has said. */
  meet(name: string, hue: number) {
    if (this.me?.name === name && this.me.hue === hue) return;
    this.me = { name, hue };
    this.soon();
  }
  here(where: Where) {
    this.where = where;
    this.soon();
  }
  joined() {
    this.joinedIn = true;
    this.asking = true;
    this.show(this.view ?? []);
    this.say();
  }
  lost() {
    this.joinedIn = false;
    if (this.view) this.show(null);
  }

  heard(message: any) {
    const peer = peerOf(message);
    if (!peer || peer.key === this.key) return;
    const others = (this.view ?? []).filter((p) => p.key !== peer.key);
    if (message.gone) {
      this.seen.delete(peer.key);
      if (others.length !== this.view?.length) this.show(others);
      return;
    }
    if (others.length >= MOST) return;
    this.seen.set(peer.key, Date.now());
    const was = this.view?.find((p) => p.key === peer.key);
    // Kept in one order, so the names don't jump about.
    if (JSON.stringify(was) !== JSON.stringify(peer)) this.show([...others, peer].sort((a, b) => a.hue - b.hue || (a.key < b.key ? -1 : 1)));
    if (message.asking) this.say();
  }

  private show(view: Peer[] | null) {
    this.view = view;
    this.changed();
  }
  private forget() {
    const now = Date.now();
    const still = this.view?.filter((p) => now - (this.seen.get(p.key) ?? 0) < GONE);
    if (still && still.length !== this.view!.length) this.show(still);
  }
  /** Moves are sent a few times a second at most, and only when there's someone to see them. */
  private soon() {
    this.timer ??= setTimeout(() => {
      this.timer = undefined;
      if (this.asking || (this.view?.length && JSON.stringify([this.me, this.where]) !== this.said)) this.say();
    }, PAUSE);
  }
  private say() {
    if (!this.joinedIn || !this.me || !this.where) return;
    this.said = JSON.stringify([this.me, this.where]);
    this.send({ key: this.key, ...this.me, ...this.where, ...(this.asking && { asking: true }) });
    this.asking = false;
  }

  /** The page is closing. If it's only been put aside, the next beat says so. */
  bye() {
    if (this.joinedIn) this.send({ key: this.key, gone: true });
  }
  leave() {
    clearInterval(this.beat);
    clearTimeout(this.timer);
    this.bye();
    this.joinedIn = false;
  }
}
