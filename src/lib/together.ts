import { Directory, File, Paths } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import * as Y from 'yjs';

import { server } from '@/lib/account';
import { dropRoom, keepRoom, loadRoom } from '@/lib/browser-store';
import { Carrier, type Parcel } from '@/lib/carrier';
import { Company, HUES, type Peer, type Where } from '@/lib/company';
import { Alert, device } from '@/lib/device';
import { isBlank, mediaIds, type Book, type Media, type Together } from '@/lib/model';
import { mergeKept, Room, toText, type Change, type Drawer, type Line, type RoomKept, type RoomView } from '@/lib/room';
import { dress, fill, lookOfRoom, markOf, readPages, setMark } from '@/lib/room-doc';
import { sessionStorage as storage } from '@/lib/session-storage';
import { addJoined, booksTogether, findBook, followLook, setPages, setTogether } from '@/lib/store';
import { fetchFile, removeJournalFiles, sendFile } from '@/lib/together-files';

const web = Platform.OS === 'web';

const SAY: [RegExp, string][] = [
  [/no_invite/, 'This invitation doesn’t work any more. Ask for a new one.'],
  [/journal_full/, 'Five people are already writing in this journal, which is as many as it can hold.'],
  [/too_many_journals/, 'You’re already writing 50 journals with others. Stop one of them first.'],
  [/journal_too_big|bad_change/, 'This journal is too long to write together.'],
  [/not_the_owner/, 'Only the journal’s owner can remove someone.'],
  [/signed_out|not_signed_in/, 'Sign in first, with the account you use for this journal.'],
  [/fetch|network/i, 'Papyr couldn’t connect. Check your internet and try again.'],
];
function explain(e: unknown): Error {
  const said = e instanceof Error ? e.message : String(e);
  console.warn('Writing together failed', said);
  return new Error(SAY.find(([sign]) => sign.test(said))?.[1] ?? 'Something went wrong. Try again in a moment.');
}

async function whoAmI(): Promise<string> {
  const { data } = await server().auth.getSession();
  if (!data.session) throw new Error('signed_out');
  return data.session.user.id;
}
async function call<T>(name: string, args: object): Promise<T> {
  const { data, error } = await server().rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** How often to look for changes whose message never came. */
const LOOK = 25000;
/** A channel can't be joined again until it has been left. */
const leaving = new Map<string, Promise<unknown>>();

/** Joins one of a journal's private channels. */
function tune(topic: string, event: string, heard: (payload: any) => void, joined: () => void, lost = () => {}) {
  let over = false;
  let channel: ReturnType<ReturnType<typeof server>['channel']> | undefined;
  let on = false;
  (async () => {
    await leaving.get(topic);
    await server().realtime.setAuth();
    if (over) return;
    channel = server()
      .channel(topic, { config: { private: true } })
      .on('broadcast', { event }, ({ payload }) => heard(payload))
      .subscribe((status) => {
        if (over) return;
        on = status === 'SUBSCRIBED';
        if (on) joined();
        else lost();
      });
  })().catch((e) => console.warn('Could not listen for changes', e));
  return {
    // Unless the channel is open it would go another, slower way.
    send: (payload: object) => {
      if (on) channel?.send({ type: 'broadcast', event, payload }).catch(() => {});
    },
    leave: () => {
      over = true;
      if (channel) leaving.set(topic, server().removeChannel(channel).catch(() => {}));
    },
  };
}

export type Writer = { /** What they're known by when they're removed. */ seat: string; name: string; me: boolean; owner: boolean };
/** How a journal stands. `line` is the end of its private topics, which changes when someone is removed. */
type Standing = { writers: Writer[]; line?: string };
const topic = (kind: string, id: string, line: string) => (line ? `${kind}:${id}:${line}` : `${kind}:${id}`);

/** `met` is told how the journal stands each time the server is asked. */
function lineTo({ id, me }: Pick<Together, 'id' | 'me'>, met: (at: Standing) => void): Line {
  let line: string | undefined;
  let move = () => {};
  // Signed out, or in as someone else, the server would say this isn't their journal. That's no reason to take it off them.
  const ask = async <T>(name: string, args: object) => {
    if ((await whoAmI()) !== me) throw new Error('signed_out');
    return call<T>(name, { link: id, ...args });
  };
  return {
    read: async () => {
      const at = await ask<({ last: number; packed: number } & Standing) | null>('read_journal', {});
      if (at) {
        met(at);
        if (line !== (at.line ?? '')) {
          line = at.line ?? '';
          move();
        }
      }
      return at;
    },
    changes: (after) => ask<Change[]>('read_changes', { after }),
    write: (data) => ask<number>('write_change', { data }),
    pack: (upto, data) => ask('pack_journal', { upto, data }),
    listen(heard, joined) {
      let channel: ReturnType<typeof tune> | undefined;
      // Where to listen isn't known until the server has been asked.
      move = () => {
        channel?.leave();
        channel = tune(topic('journal', id, line!), 'change', heard, joined);
      };
      if (line !== undefined) move();
      const timer = setInterval(joined, LOOK);
      const awake = AppState.addEventListener('change', (state) => state === 'active' && joined());
      if (web) window.addEventListener('online', joined);
      return () => {
        move = () => {};
        channel?.leave();
        clearInterval(timer);
        awake.remove();
        if (web) window.removeEventListener('online', joined);
      };
    },
  };
}

const roomFile = (name: string) => new File(Paths.document, 'together', `${name}.json`);

/** Named after the account too, so two people sharing a device don't share what's unsent. */
const nameOf = ({ id, me }: Pick<Together, 'id' | 'me'>) => `${id}-${me.slice(0, 8)}`;
function drawerFor(together: Pick<Together, 'id' | 'me'>): Drawer {
  const name = nameOf(together);
  const prefix = `papyr-unsent-${name}-`;
  const mine = prefix + Math.random().toString(36).slice(2, 10);
  let taken: string[] = [];
  return {
    async load() {
      if (web) return loadRoom(name);
      const f = roomFile(name);
      return f.exists ? (JSON.parse(await f.text()) as RoomKept) : undefined;
    },
    async keep(kept) {
      if (web) return keepRoom(name, kept, mergeKept);
      const dir = new Directory(Paths.document, 'together');
      if (!dir.exists) dir.create();
      const f = roomFile(name);
      if (!f.exists) f.create();
      await f.write(JSON.stringify(kept));
    },
    unsent() {
      if (!storage) return [];
      taken = Array.from({ length: storage.length }, (_, i) => storage!.key(i)).filter((k): k is string => !!k?.startsWith(prefix));
      return taken.map((k) => storage!.getItem(k)).filter((v) => v !== null);
    },
    hold(data) {
      try {
        if (data) storage?.setItem(mine, data);
        else storage?.removeItem(mine);
        taken.forEach((k) => storage?.removeItem(k));
        taken = [];
      } catch (e) {
        console.warn('Could not hold what isn’t sent yet', e);
      }
    },
  };
}
async function empty(together: Together) {
  try {
    const drawer = drawerFor(together);
    drawer.unsent();
    drawer.hold(null);
    if (web) await dropRoom(nameOf(together));
    else if (roomFile(nameOf(together)).exists) roomFile(nameOf(together)).delete();
  } catch (e) {
    console.warn('Could not clear away a journal written together', e);
  }
}

/** Puts what's in the room on the shelf's copy, which the rest of Papyr reads. */
function project(bookId: string, room: Room) {
  const book = findBook(bookId);
  if (!book?.together || !room.view.version) return;
  try {
    const pages = readPages(room.doc, book.pages);
    // Nothing has come from the server yet, so there's nothing to replace the reader's copy with.
    if (pages.every(isBlank) && !room.doc.getArray('pages').length && !book.pages.every(isBlank)) return;
    setPages(bookId, pages);
    dressed(bookId, room);
  } catch (e) {
    console.warn('Could not read a journal written together', e);
  }
}

/** Gives the shelf's copy the title and cover everyone else has. */
function dressed(bookId: string, room: Room) {
  const book = findBook(bookId);
  const look = lookOfRoom(room.doc);
  if (!book?.together || !look) return;
  const text = JSON.stringify(look);
  if (book.together.look === text) return;
  // Journals begun before covers were kept in step: whoever started it has the real one.
  if (book.together.look === undefined && book.together.mine) {
    dress(room.doc, book);
    setTogether(bookId, { ...book.together, look: JSON.stringify(lookOfRoom(room.doc)) });
  } else followLook(bookId, look, text);
}

/** Sends this journal's photos and videos to the others, and fetches theirs. */
function carrierFor(bookId: string, { id, me }: Together, room: Room) {
  const parcels = (): Parcel[] => {
    const book = findBook(bookId);
    if (book?.together?.id !== id) return [];
    const { cover } = book;
    const shown: Media[] = [...(cover?.photo && !cover.art ? [cover.photo] : []), ...book.pages.flatMap((p) => p.media.filter((m) => mediaIds(p.doc).has(m.id)))];
    return [...new Map(shown.map((m) => [m.id, { id: m.id, kind: m.kind, here: !!m.uri, theirs: !!m.theirs }])).values()];
  };
  const asMe = async () => {
    if ((await whoAmI()) !== me) throw new Error('signed_out');
  };
  return new Carrier(
    {
      parcels,
      mark: (mediaId) => markOf(room.doc, mediaId),
      send: async (p) => {
        await asMe();
        return sendFile(id, bookId, p);
      },
      sent: (mediaId, mark) => setMark(room.doc, mediaId, mark),
      fetch: async (p, mark) => {
        await asMe();
        await fetchFile(id, bookId, p, mark);
      },
    },
    () => listeners.forEach((l) => l()),
  );
}

/** The journal isn't theirs to write in any more. What's on this device stays, as a journal of their own. */
function ended(bookId: string, room: Room) {
  const book = findBook(bookId);
  // They know, if they're the one leaving.
  if (!book?.together || parting.has(bookId)) return;
  project(bookId, room);
  const { together } = book;
  setTogether(bookId, undefined);
  room.close().then(() => empty(together));
  Alert.alert(`“${book.title}” isn’t shared with you any more`, `Everything written so far is still in your copy on this ${device}. What you write from now on is only yours.`);
}

const SHOW = 150;
/** Time for a page that's closing to hand over its last words, and for one that's opened again to find everything in place. */
const LINGER = 1500;

type Open = { room: Room; carrier: Carrier; company: Company; part: () => void; users: number; closing?: ReturnType<typeof setTimeout> };
const open = new Map<string, Open>();
/** Journals being brought up to date or put away. */
const busy = new Map<string, Promise<unknown>>();
/** Files being carried for journals that aren't on screen, and the journals someone is waiting to open. */
const errands = new Map<string, Carrier>();
const entering = new Set<string>();
/** Journals this person is just leaving. */
const parting = new Set<string>();
const listeners = new Set<() => void>();

/** Finds out who else has the journal open. If it can't, the writing carries on without. */
function keepCompany({ id }: Together) {
  const company: Company = new Company(
    (message) => channel?.send(message),
    () => listeners.forEach((l) => l()),
  );
  let channel: ReturnType<typeof tune> | undefined;
  let line: string | undefined;
  let over = false;
  const listen = (next = '') => {
    if (over || line === next) return;
    line = next;
    channel?.leave();
    // Whoever was here is asked again, so someone who was removed doesn't seem to be.
    company.lost();
    channel = tune(topic('places', id, next), 'place', (m) => company.heard(m), () => company.joined(), () => company.lost());
  };
  const bye = () => company.bye();
  const part = () => {
    if (web) window.removeEventListener('beforeunload', bye);
    over = true;
    company.leave();
    channel?.leave();
  };
  // By `pagehide` it's too late to send anything.
  if (web) window.addEventListener('beforeunload', bye);
  return { company, listen, part };
}

/** A journal can become theirs, when its owner goes. */
function noteOwner(bookId: string, writers: Writer[]) {
  const together = findBook(bookId)?.together;
  const mine = writers.some((w) => w.me && w.owner);
  if (together && together.mine !== mine) setTogether(bookId, { ...together, mine });
}

function makeRoom(book: Book, met?: (at: Standing) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let drawn = 0;
  let state = '';
  const stands = (at: Standing) => {
    noteOwner(book.id, at.writers);
    met?.(at);
  };
  const made = new Room(lineTo(book.together!, stands), drawerFor(book.together!), (room) => {
    const back = room.view.state === 'live' && state !== 'live';
    state = room.view.state;
    if (state === 'ended') {
      clearTimeout(timer);
      carrier.stop();
      ended(book.id, room);
    } else if (room.view.version !== drawn) {
      drawn = room.view.version;
      timer ??= setTimeout(() => {
        timer = undefined;
        project(book.id, room);
        if (room.view.state === 'live') carrier.run();
      }, SHOW);
    }
    // Whatever failed while offline is worth another try.
    if (back) carrier.run(true);
    listeners.forEach((l) => l());
  });
  const carrier = carrierFor(book.id, book.together!, made);
  return { room: made, carrier };
}

function enterRoom(bookId: string): () => void {
  let left = false;
  let mine: Open | undefined;
  (async () => {
    entering.add(bookId);
    while (busy.has(bookId)) {
      errands.get(bookId)?.stop();
      await busy.get(bookId);
    }
    entering.delete(bookId);
    const book = findBook(bookId);
    if (left || !book?.together) return;
    mine = open.get(bookId);
    if (!mine) {
      const { company, listen, part } = keepCompany(book.together);
      const at = places.get(bookId);
      if (at) company.here(at);
      // Their colour is their place in the list, which is in the same order for everyone.
      const met = ({ writers, line }: Standing) => {
        listen(line);
        const seat = writers.findIndex((w) => w.me);
        if (seat >= 0) company.meet(writers[seat].name, seat % HUES.length);
      };
      mine = { ...makeRoom(book, met), company, part, users: 0 };
      open.set(bookId, mine);
      mine.room.open();
    }
    clearTimeout(mine.closing);
    mine.users++;
    listeners.forEach((l) => l());
  })();
  return () => {
    left = true;
    const it = mine;
    if (!it || --it.users > 0) return;
    it.closing = setTimeout(() => {
      open.delete(bookId);
      places.delete(bookId);
      it.part();
      const unfinished = it.carrier.working;
      it.carrier.stop();
      busy.set(
        bookId,
        it.room.close().then(() => {
          project(bookId, it.room);
          busy.delete(bookId);
          // Photos still on their way go on without the journal being open.
          if (unfinished) visit(bookId);
        }),
      );
    }, LINGER);
  };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Keeps a journal in step with everyone else's while it's on screen. */
export function useTogether(book: Book | undefined): RoomView | undefined {
  const id = book?.id;
  const journal = book?.together?.id;
  useEffect(() => (id && journal ? enterRoom(id) : undefined), [id, journal]);
  return useSyncExternalStore(subscribe, () => (id && journal ? open.get(id)?.room.view : undefined), () => undefined);
}

/** Whether the server has no more room for this journal's photos and videos. */
export function useNoRoom(book: Book | undefined): boolean {
  const id = book?.together && book.id;
  return useSyncExternalStore(subscribe, () => !!id && !!open.get(id)?.carrier.full, () => false);
}

/** Who else has the journal open, or null while there's no telling. */
export function useCompany(book: Book | undefined): Peer[] | null {
  const id = book?.together && book.id;
  return useSyncExternalStore(subscribe, () => (id && open.get(id)?.company.view) || null, () => null);
}
/** Where this person is in each open journal, kept for when it's connected. */
const places = new Map<string, Where>();
export function here(bookId: string, where: Where) {
  places.set(bookId, where);
  open.get(bookId)?.company.here(where);
}

export async function exchange(bookId: string, seen: string, written: string | null): Promise<string> {
  const room = open.get(bookId)?.room;
  if (!room) throw new Error('The journal has been put away');
  return room.exchange(seen, written);
}

/** Sends what was written offline last time, and brings the shelf up to date. */
export async function catchUp() {
  for (const { id } of booksTogether()) await visit(id);
}

/** Brings a journal that isn't on screen up to date, its photos and videos too. `change` is something to do to it on the way. */
async function visit(bookId: string, change?: (room: Room) => void) {
  if (change) while (busy.has(bookId)) {
    errands.get(bookId)?.stop();
    await busy.get(bookId);
  }
  const now = open.get(bookId);
  if (now) return change?.(now.room);
  const book = findBook(bookId);
  if (!book?.together || busy.has(bookId)) return;
  const errand = (async () => {
    const { room, carrier } = makeRoom(book);
    errands.set(bookId, carrier);
    try {
      await room.ready;
      change?.(room);
      await room.refresh();
      project(bookId, room);
      // Someone opening the journal doesn't have to wait for this.
      if (room.view.state === 'live' && !entering.has(bookId)) await Promise.race([carrier.run(), carrier.over]);
    } finally {
      carrier.stop();
      errands.delete(bookId);
      await room.close();
    }
    project(bookId, room);
  })().catch((e) => console.warn('Could not catch up', e));
  busy.set(bookId, errand);
  await errand;
  busy.delete(bookId);
}

/** Gives everyone the title and cover this copy has just been given. */
export async function shareLook(bookId: string) {
  const { together, title } = findBook(bookId) ?? {};
  if (!together) return;
  await visit(bookId, (room) => {
    const book = findBook(bookId);
    if (book) dress(room.doc, book);
  });
  // Only the invitation shows this one, so it's no matter if it can't be changed.
  await call('rename_journal', { link: together.id, title }).catch(() => {});
}

/** Puts a journal online, for people who are invited to it. */
export async function startTogether(bookId: string, name: string) {
  const book = findBook(bookId);
  if (!book || book.together) return;
  try {
    const me = await whoAmI();
    const { id } = await call<{ id: string }>('start_journal', { title: book.title, name });
    const doc = new Y.Doc();
    fill(doc, book);
    const state = toText(Y.encodeStateAsUpdate(doc));
    try {
      const cursor = await call<number>('write_change', { link: id, data: state });
      await drawerFor({ id, me }).keep({ state, cursor });
    } catch (e) {
      // Nobody has been invited yet, so it can simply go.
      await call('leave_journal', { link: id }).catch(() => {});
      throw e;
    }
    setPages(bookId, readPages(doc, book.pages));
    setTogether(bookId, { id, me, mine: true, look: JSON.stringify(lookOfRoom(doc)) });
    // Its photos and videos follow by themselves.
    visit(bookId);
  } catch (e) {
    throw explain(e);
  }
}

/** Who writes in a journal, and its invitation. */
export async function readTogether(bookId: string): Promise<{ invite: string; writers: Writer[] } | null> {
  const together = findBook(bookId)?.together;
  if (!together) return null;
  try {
    if ((await whoAmI()) !== together.me) throw new Error('signed_out');
    const at = await call<{ invite: string; writers: Writer[] } | null>('read_journal', { link: together.id });
    if (at) noteOwner(bookId, at.writers);
    return at;
  } catch (e) {
    throw explain(e);
  }
}

/** Stops someone writing in a journal, and renews its invitation so the old one can't bring them back. Only its owner can. */
export async function removeWriter(bookId: string, seat: string) {
  const together = findBook(bookId)?.together;
  if (!together) return;
  try {
    if ((await whoAmI()) !== together.me) throw new Error('signed_out');
    await call('remove_writer', { link: together.id, seat });
  } catch (e) {
    throw explain(e);
  }
}

export async function readInvite(token: string): Promise<{ title: string; from: string } | null> {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  try {
    return await call('read_invite', { token });
  } catch (e) {
    throw explain(e);
  }
}

/** Accepts an invitation, and answers with the journal that's now on the shelf. */
export async function joinTogether(token: string, name: string): Promise<string> {
  try {
    const me = await whoAmI();
    const { id, mine } = await call<{ id: string; mine: boolean }>('join_journal', { token, name });
    const have = booksTogether().find((b) => b.together?.id === id && b.together.me === me);
    if (have) return have.id;
    const room = new Room(lineTo({ id, me }, () => {}), drawerFor({ id, me }), () => {});
    await room.refresh();
    const { state } = room.view;
    await room.close();
    if (state !== 'live') throw new Error('network');
    const look = lookOfRoom(room.doc);
    if (!look) throw new Error('network');
    return addJoined({ ...look, pages: readPages(room.doc, []), together: { id, me, mine, look: JSON.stringify(look) } });
  } catch (e) {
    throw explain(e);
  }
}

/** Sends the others whatever only this device has, as they won't be able to get it later. */
async function sendTheRest(bookId: string) {
  while (busy.has(bookId)) await busy.get(bookId);
  const now = open.get(bookId);
  if (!now) return visit(bookId);
  await now.room.refresh();
  if (now.room.view.state === 'live') await Promise.race([now.carrier.run(true), now.carrier.over]);
  await now.room.refresh();
}

/**
 * Leaves a journal to the others; if it was theirs, one of the others becomes its owner. It's taken offline when `end` says so,
 * which only its owner can do, or when nobody else is left. The copy on this device is kept.
 */
export async function leaveTogether(bookId: string, end = false) {
  const together = findBook(bookId)?.together;
  if (!together) return;
  parting.add(bookId);
  try {
    if ((await whoAmI()) !== together.me) throw new Error('signed_out');
    if (!end) await sendTheRest(bookId);
    if (end || !(await call<boolean>('pass_on_journal', { link: together.id }))) {
      // Files go first: once the journal is gone, nobody may remove them.
      await removeJournalFiles(together.id);
      await call('leave_journal', { link: together.id });
    }
  } catch (e) {
    throw explain(e);
  } finally {
    parting.delete(bookId);
  }
  setTogether(bookId, undefined);
  open.get(bookId)?.carrier.stop();
  errands.get(bookId)?.stop();
  await busy.get(bookId);
  await open.get(bookId)?.room.close();
  await empty(together);
}

/** An invitation opened before signing in, to come back to afterwards. Signing in can leave the page. */
const WAITING = 'papyr-invite';
export const holdInvite = (token: string | null) => {
  try {
    if (token) storage?.setItem(WAITING, token);
    else storage?.removeItem(WAITING);
  } catch {}
};
export const heldInvite = () => storage?.getItem(WAITING) ?? null;
