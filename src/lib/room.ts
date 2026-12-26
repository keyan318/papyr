/**
 * Keeps one journal the same for everyone writing in it. Changes made here are kept on the device until the server has them,
 * so nothing is lost offline; changes from others are fetched in order. It knows nothing of where either is, so it can be tested alone.
 */
import * as Y from 'yjs';

import { settle, tidy } from './room-doc';

export type Change = { seq: number; data: string };
export type RoomKept = { state: string; cursor: number };

/** The way to the server. */
export type Line = {
  /** Null once the journal is gone, or this account may no longer write in it. */
  read(): Promise<{ last: number; packed: number } | null>;
  changes(after: number): Promise<Change[]>;
  /** Answers with the number the change was given. */
  write(data: string): Promise<number>;
  pack(upto: number, data: string): Promise<void>;
  /** Listens for others' changes. Long ones come without their data. `joined` is called each time the line opens. */
  listen(heard: (c: { seq: number; data?: string }) => void, joined: () => void): () => void;
};
/** The place on this device. What hasn't been sent is held apart, at once, so it survives the app being closed. */
export type Drawer = {
  load(): Promise<RoomKept | undefined>;
  keep(kept: RoomKept): Promise<unknown>;
  /** Everything held and not yet sent, by any tab. */
  unsent(): string[];
  /** Holds this in place of everything `unsent` answered with, or nothing at all. */
  hold(data: string | null): void;
};

export const toText = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
export const toBytes = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export const mergeKept = (a: RoomKept, b: RoomKept): RoomKept => ({ state: toText(Y.mergeUpdates([toBytes(a.state), toBytes(b.state)])), cursor: Math.max(a.cursor, b.cursor) });

const SEND = 250;
const KEEP = 800;
const SOONEST = 2000;
const LATEST = 30000;
/** After this many changes they're packed into one. */
const MANY = 300;

export type RoomView = { version: number; state: 'joining' | 'live' | 'offline' | 'full' | 'ended' };

const ELSEWHERE = 'elsewhere';

export class Room {
  readonly doc = new Y.Doc();
  view: RoomView = { version: 0, state: 'joining' };
  /** Settles once what's on this device has been read. */
  readonly ready: Promise<void>;

  private cursor = 0;
  private pending: Uint8Array[] = [];
  private stale = true;
  private syncing: Promise<void> | undefined;
  private wait = SOONEST;
  private timers: { send?: ReturnType<typeof setTimeout>; keep?: ReturnType<typeof setTimeout> } = {};
  private deaf: (() => void) | undefined;
  private closed = false;

  private line: Line;
  private drawer: Drawer;
  private changed: (room: Room) => void;

  constructor(line: Line, drawer: Drawer, changed: (room: Room) => void) {
    this.line = line;
    this.drawer = drawer;
    this.changed = changed;
    this.ready = this.load();
  }

  private async load() {
    const kept = await this.drawer.load().catch((e) => void console.warn('Could not read a journal written together', e));
    if (kept && this.take(kept.state)) this.cursor = kept.cursor;
    const unsent = this.drawer.unsent().filter((data) => this.take(data));
    this.pending = unsent.map(toBytes);
    if (unsent.length) this.hold();
    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== ELSEWHERE) {
        this.pending.push(update);
        this.hold();
        this.timers.send ??= setTimeout(() => {
          this.timers.send = undefined;
          this.sync();
        }, SEND);
      }
      this.timers.keep ??= setTimeout(() => this.keep(), KEEP);
      this.tell({ version: this.view.version + 1 });
    });
    this.tell({ version: 1 });
  }

  private tell(change: Partial<RoomView>) {
    this.view = { ...this.view, ...change };
    this.changed(this);
  }
  private hold() {
    this.drawer.hold(this.pending.length ? toText(Y.mergeUpdates(this.pending)) : null);
  }
  private async keep() {
    clearTimeout(this.timers.keep);
    this.timers.keep = undefined;
    await this.drawer.keep({ state: toText(Y.encodeStateAsUpdate(this.doc)), cursor: this.cursor }).catch((e) => console.warn('Could not save a journal written together', e));
  }

  /** Brings in a change from elsewhere. One that can't be read is passed over, so it can't stop the ones after it. */
  private take(data: string) {
    try {
      let touched: Y.AbstractType<any>[] = [];
      const note = (tr: Y.Transaction) => (touched = [...tr.changedParentTypes.keys()] as Y.AbstractType<any>[]);
      this.doc.once('afterTransaction', note);
      Y.applyUpdate(this.doc, toBytes(data), ELSEWHERE);
      this.doc.off('afterTransaction', note);
      // Yjs doesn't report changes to a page that nothing has asked for yet, so the first time one is seen it's checked whole.
      for (const [name, type] of [...this.doc.share]) if (name.startsWith('body:') && !(type instanceof Y.XmlFragment)) touched.push(this.doc.getXmlFragment(name));
      tidy(this.doc, new Set(touched));
      return true;
    } catch (e) {
      console.warn('Passed over a change that could not be read', e);
      return false;
    }
  }

  /** Something written here. */
  write(update: Uint8Array) {
    Y.applyUpdate(this.doc, update, 'page');
    settle(this.doc);
  }

  /** The page's own copy of the document hands over what was written on it, and gets what it hasn't seen. */
  async exchange(seen: string, written: string | null): Promise<string> {
    await this.ready;
    if (written) this.write(toBytes(written));
    return toText(Y.encodeStateAsUpdate(this.doc, toBytes(seen)));
  }

  /** Goes online, and stays there until closed. */
  async open() {
    await this.ready;
    if (this.closed) return;
    this.deaf = this.line.listen(
      ({ seq, data }) => {
        if (seq <= this.cursor) return;
        if (data && seq === this.cursor + 1) {
          this.cursor = seq;
          this.take(data);
        } else this.refresh();
      },
      () => this.refresh(),
    );
    await this.refresh();
  }

  /** Asks the server whether anything was missed. */
  refresh() {
    this.stale = true;
    return this.sync();
  }

  private sync(): Promise<void> {
    if (this.view.state === 'ended') return Promise.resolve();
    this.syncing ??= this.run().finally(() => {
      this.syncing = undefined;
      // Asked for just as the last round was ending.
      if (this.stale && this.view.state === 'live') this.sync();
    });
    return this.syncing;
  }

  private async run() {
    await this.ready;
    clearTimeout(this.timers.send);
    this.timers.send = undefined;
    try {
      while (this.stale || this.pending.length) {
        if (this.stale) {
          this.stale = false;
          const at = await this.line.read();
          if (!at) return this.end();
          while (this.cursor < at.last) {
            const rows = await this.line.changes(this.cursor);
            if (!rows.length) break;
            for (const { seq, data } of rows) {
              if (seq <= this.cursor) continue;
              this.take(data);
              this.cursor = seq;
            }
          }
          if (at.last - at.packed > MANY && !this.pending.length) {
            await this.line.pack(this.cursor, toText(Y.encodeStateAsUpdate(this.doc))).catch((e) => console.warn('Could not pack a journal', e));
          }
        }
        if (this.pending.length) {
          const batch = this.pending.slice();
          const seq = await this.line.write(toText(Y.mergeUpdates(batch)));
          this.pending.splice(0, batch.length);
          this.hold();
          if (seq === this.cursor + 1) this.cursor = seq;
          else if (seq > this.cursor) this.stale = true;
        }
      }
      this.wait = SOONEST;
      if (this.view.state !== 'live') this.tell({ state: 'live' });
    } catch (e) {
      const said = e instanceof Error ? e.message : String(e);
      if (said.includes('not_a_writer')) return this.end();
      this.stale = true;
      if (said.includes('journal_too_big') || said.includes('bad_change')) return this.tell({ state: 'full' });
      if (this.view.state !== 'offline') this.tell({ state: 'offline' });
      if (this.closed) return;
      this.timers.send ??= setTimeout(() => {
        this.timers.send = undefined;
        this.sync();
      }, this.wait);
      this.wait = Math.min(this.wait * 2, LATEST);
    }
  }

  private end() {
    this.tell({ state: 'ended' });
    this.close();
  }

  /** Puts the journal away: what was written is kept, and sent if it can be. */
  async close() {
    if (this.closed) return;
    this.closed = true;
    this.deaf?.();
    await this.ready;
    if (this.pending.length && this.view.state !== 'ended') await this.sync();
    clearTimeout(this.timers.send);
    await this.keep();
  }
}
