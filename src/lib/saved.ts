/** Saves the reader's journals to their account, and brings in what they've written on other devices. How the two are put together is in saver.ts. */
import { File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { currentAccount, justSignedIn, logOut, server, subscribe as onAccount } from '@/lib/account';
import { keepSaved, loadSaved } from '@/lib/browser-store';
import { Carrier, NoRoom, type Mark, type Parcel } from '@/lib/carrier';
import { cleanBook, cleanReader, cleanShelves } from '@/lib/clean';
import { hasBlankEnd, newPage, withBlankEnd } from '@/lib/migrate';
import { isBlank, mediaIds, type Book, type Media, type Page, type Reader, type Shelf } from '@/lib/model';
import { PAGE, Refused, Saver, sum, type Here, type Item, type Row, type State, type There } from '@/lib/saver';
import { amend, deleteBook, everything, keepFetched, pictureToShare, ready, refreshHere, setOwner, setThrown, settleHere, subscribe as onChange, thrownOut, TOO_BIG, videoToShare } from '@/lib/store';
import { catchUp } from '@/lib/together';

const web = Platform.OS === 'web';

/* ---- What's here, in the parts that saver.ts works with ---- */

/** The library's own item: its shelves, and who is writing. */
const LIBRARY = 'library';
const SHELF = 'shelf:';
const ABOUT = ['name', 'birthday', 'welcomedAt', 'answers', 'since'] as const;
const LOOK = ['title', 'cloth', 'ink', 'createdAt', 'shelfId', 'guideId', 'cover', 'finishedAt', 'link', 'place', 'together', 'song'] as const;

const bare = ({ id, kind, width, height }: Media) => ({ id, kind, width, height });
const asks = (n: Page['doc']): boolean => n?.type === 'prompt' || !!n?.content?.some(asks);
/** An empty page at the end is only somewhere to write next. Every device adds its own. */
const isSpare = (p: Page) => isBlank(p) && (!!p.spare || (!p.printed && !asks(p.doc)));

const sheets = new WeakMap<Page, object>();
function sheet(p: Page) {
  let made = sheets.get(p);
  if (!made) {
    const used = mediaIds(p.doc);
    made = { id: p.id, createdAt: p.createdAt || 0, title: p.title, doc: p.doc, media: p.media.filter((m) => used.has(m.id)).map(bare), ...(p.printed !== undefined && { printed: p.printed }) };
    sheets.set(p, made);
  }
  return made;
}
const items = new WeakMap<Book, Item>();
function bookItem(b: Book): Item {
  let made = items.get(b);
  if (!made) {
    const parts: Item['parts'] = {};
    for (const key of LOOK) if (b[key] !== undefined) parts[key] = b[key];
    // Some early journals have no date, and one without is refused when it's read back.
    parts.createdAt = b.createdAt || 0;
    if (b.cover?.photo) parts.cover = { ...b.cover, photo: bare(b.cover.photo) };
    // Only which song it is. The file stays on this device, and goes online with a shared copy.
    if (b.song) parts.song = { ...b.song, uri: '' };
    // One written with others has its pages kept by the journal they share.
    const pages = b.together ? [] : b.pages.slice(0, b.pages.findLastIndex((p) => !isSpare(p)) + 1);
    for (const p of pages) parts[PAGE + p.id] = sheet(p);
    made = { parts, order: pages.map((p) => p.id) };
    items.set(b, made);
  }
  return made;
}
function libraryItem(shelves: Shelf[], reader: Reader): Item {
  const parts: Item['parts'] = {};
  for (const key of ABOUT) if (reader[key]) parts[key] = reader[key];
  for (const s of shelves) parts[SHELF + s.id] = s;
  return { parts, order: shelves.map((s) => s.id) };
}

/** The whole of an item as the server keeps it: a book's own shape, or the library's. */
function pack(id: string, { parts, order }: Item) {
  const plain = Object.fromEntries(Object.entries(parts).filter(([k]) => !k.startsWith(PAGE) && !k.startsWith(SHELF)));
  return id === LIBRARY ? { reader: plain, shelves: order.map((s) => parts[SHELF + s]) } : { ...plain, id, pages: order.map((p) => parts[PAGE + p]) };
}
/** Reads an item back, checked as carefully as anything else from outside. Undefined if it can't be made out. */
function unpack(id: string, data: any, me: string): Item | undefined {
  if (id === LIBRARY) {
    const given = data?.reader ?? {};
    const reader = cleanReader(given);
    if (!reader) return undefined;
    return libraryItem(cleanShelves(data.shelves), { ...reader, since: given.since ? reader.since : 0 });
  }
  const book = cleanBook({ ...data, id });
  if (!book) return undefined;
  const t = data.together;
  if (t && /^[0-9a-f]{32}$/.test(t.id) && t.me === me) book.together = { id: t.id, me, mine: t.mine === true, ...(typeof t.look === 'string' && { look: t.look }) };
  return bookItem(book);
}

/** Makes a book of its parts again. What's already here is used as it is, so its files stay where they are. */
function bookOf(id: string, { parts, order }: Item, old: Book | undefined, me: string): Book {
  const files = new Map([...(old?.pages.flatMap((p) => p.media) ?? []), ...(old?.cover?.photo ? [old.cover.photo] : [])].map((m) => [m.id, m]));
  const placed = (m: Media): Media => files.get(m.id) ?? { ...m, uri: '' };
  const look = Object.fromEntries(LOOK.map((key) => [key, parts[key]])) as unknown as Book;
  if (look.cover?.photo) look.cover = { ...look.cover, photo: placed(look.cover.photo) };
  if (look.song && look.song.id === old?.song?.id) look.song = old.song;
  const pages = order.map((pageId) => {
    const part = parts[PAGE + pageId] as Page;
    const have = old?.pages.find((p) => p.id === pageId);
    return have && sum(sheet(have)) === sum(part) ? have : { ...part, media: part.media.map(placed) };
  });
  const spare = old?.pages.at(-1);
  if (spare && isSpare(spare) && !order.includes(spare.id) && !hasBlankEnd(pages)) pages.push(spare);
  return { ...look, id, pages: look.together ? (old?.pages ?? [newPage()]) : withBlankEnd(pages, look.guideId), saved: me };
}

function hereFor(me: string, arrived: { together: boolean }): Here {
  const find = (id: string) => everything().books.find((b) => b.id === id);
  const mine = (b: Book) => !b.draft && (!b.saved || b.saved === me) && (!b.together || b.together.me === me);
  return {
    ids: () => [LIBRARY, ...everything().books.filter(mine).map((b) => b.id)],
    item(id) {
      const { shelves, reader } = everything();
      if (id === LIBRARY) return libraryItem(shelves, reader);
      const book = find(id);
      return book && mine(book) ? bookItem(book) : undefined;
    },
    tagged: (id) => (id === LIBRARY ? everything().reader : find(id))?.saved === me,
    tag(id) {
      const { books, reader } = everything();
      if (id === LIBRARY) {
        if (reader.saved !== me) amend({ reader: { ...reader, saved: me } });
      } else if (find(id) && find(id)!.saved !== me) amend({ books: books.map((b) => (b.id === id ? { ...b, saved: me } : b)) });
    },
    put(id, item) {
      const { books, reader } = everything();
      if (id === LIBRARY) {
        const about = Object.fromEntries(ABOUT.map((key) => [key, item.parts[key]])) as Partial<Reader>;
        amend({ shelves: item.order.map((s) => item.parts[SHELF + s] as Shelf), reader: { ...reader, ...about, name: about.name ?? '', since: about.since ?? reader.since } });
        return;
      }
      const old = find(id);
      const next = bookOf(id, item, old, me);
      if (next.together && !old?.together) arrived.together = true;
      const list = old ? books.map((b) => (b.id === id ? next : b)) : [...books, next].sort((a, b) => b.createdAt - a.createdAt);
      const same = old && old.pages.length === next.pages.length && old.pages.every((p, i) => p === next.pages[i]);
      amend({ books: list }, same ? [] : [id]);
    },
    remove: (id) => deleteBook(id, false),
    // Two devices that each put up a shelf with the same name mean the same shelf.
    meet(id, coming, base) {
      if (id !== LIBRARY) return;
      const { books, shelves } = everything();
      const names = new Map(coming.order.map((s) => [(coming.parts[SHELF + s] as Shelf).name.trim().toLowerCase(), s]));
      const now = new Map<string, string>();
      for (const s of shelves) {
        const other = names.get(s.name.trim().toLowerCase());
        if (other && other !== s.id && !base.sums[SHELF + s.id] && !shelves.some((x) => x.id === other)) now.set(s.id, other);
      }
      if (!now.size) return;
      const moved = (shelfId?: string) => (shelfId && now.get(shelfId)) || shelfId;
      amend({ shelves: shelves.map((s) => (now.has(s.id) ? (coming.parts[SHELF + now.get(s.id)] as Shelf) : s)), books: books.map((b) => (moved(b.shelfId) === b.shelfId ? b : { ...b, shelfId: moved(b.shelfId) })) });
    },
    gone: () => Object.keys(thrownOut(me)),
    async buried(id) {
      const files = thrownOut(me)[id];
      setThrown(me, id, null);
      // It may have come back, written in on another device.
      if (files?.length && !find(id)) await removeFiles(me, files).catch((e) => console.warn('Could not remove files', e));
    },
    settle: settleHere,
    keep: (state) => keepState(me, state),
  };
}

/* ---- What this device and the account last agreed on ---- */

const stateFile = (me: string) => new File(Paths.document, `saved-${me}.json`);
async function keepState(me: string, state: State) {
  if (web) return void (await keepSaved(me, state));
  const f = stateFile(me);
  if (!f.exists) f.create();
  await f.write(JSON.stringify(state));
}
async function loadState(me: string): Promise<State | undefined> {
  try {
    if (web) return await loadSaved<State>(me);
    const f = stateFile(me);
    return f.exists ? JSON.parse(await f.text()) : undefined;
  } catch (e) {
    // Without it, everything is compared again from the start.
    console.warn('Could not read what was saved', e);
    return undefined;
  }
}

/* ---- The account ---- */

async function asMe(me: string) {
  const { data } = await server().auth.getSession();
  if (data.session?.user.id !== me) throw new Error('signed_out');
  return server();
}
function thereFor(me: string): There {
  const row = (id: string, version: number, data: unknown): Row | undefined => {
    if (!data) return { id, version, item: null };
    const item = unpack(id, data, me);
    return item && { id, version, item };
  };
  const call = async (name: string, args: object) => {
    const { data, error } = await (await asMe(me)).rpc(name, args);
    if (error && /item_too_big|saved_full/.test(error.message)) throw new Refused(error.message);
    if (error) throw new Error(error.message);
    return data;
  };
  return {
    async read(after) {
      const rows = ((await call('read_saved', { after })) ?? []) as { id: string; version: number; data: unknown }[];
      if (rows.length) await pause();
      const last = rows.at(-1)?.version;
      return rows.flatMap((r) => {
        const made = row(r.id, r.version, r.data);
        if (made) return [made];
        // One this version can't read mustn't hold up the rest, and is never taken for a deletion.
        console.warn('Could not make out', r.id);
        return r.version === last ? [{ id: r.id, version: r.version }] : [];
      });
    },
    async save(id, base, item) {
      const answer = await call('save_item', { item: id, base, body: item && pack(id, item) });
      if (!answer.conflict) return { version: answer.version };
      const conflict = row(id, answer.version, answer.data);
      if (!conflict) throw new Refused('unreadable');
      return { conflict };
    },
  };
}

/* ---- Photos and videos ---- */

const EXT: Record<string, Mark> = { 'video/webm': 'webm', 'video/3gpp': '3gp' };
const bucket = async (me: string) => (await asMe(me)).storage.from('saved');
async function listFiles(me: string): Promise<string[]> {
  const files = await bucket(me);
  const names: string[] = [];
  for (;;) {
    const { data, error } = await files.list(me, { limit: 1000, offset: names.length, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    names.push(...data.map((f) => f.name));
    if (data.length < 1000) return names;
  }
}
async function removeFiles(me: string, ids: string[]) {
  const names = ids.flatMap((id) => ['jpg', 'mp4', 'webm', '3gp'].map((ext) => `${me}/${id}.${ext}`));
  const files = await bucket(me);
  for (let i = 0; i < names.length; i += 400) {
    const { error } = await files.remove(names.slice(i, i + 400));
    if (error) throw error;
  }
}

/** Sends the account the files it lacks, and fetches the ones this device does. */
function carrierFor(me: string, changed: () => void) {
  const marks = new Map<string, Mark>();
  const holders = new Map<string, string>();
  const parcels = (): Parcel[] => {
    const found = new Map<string, Parcel>();
    for (const b of everything().books) {
      if (b.saved !== me || b.together) continue;
      const shows: Media[] = [...(b.cover?.photo ? [b.cover.photo] : []), ...b.pages.flatMap((p) => (p.media.length ? p.media.filter((m) => mediaIds(p.doc).has(m.id)) : []))];
      for (const m of shows) {
        // A journal that lacks it comes before one that has it.
        if (found.has(m.id) && m.uri) continue;
        found.set(m.id, { id: m.id, kind: m.kind, here: !!m.uri, theirs: false });
        holders.set(m.id, b.id);
      }
    }
    return [...found.values()];
  };
  const put = async (name: string, { body, type }: { body: ArrayBuffer; type: string }) => {
    const { error } = await (await bucket(me)).upload(`${me}/${name}`, body, { contentType: type, cacheControl: '31536000' });
    if (!error || /already exists|duplicate/i.test(error.message)) return;
    if (/row-level security/i.test(error.message)) throw new NoRoom(error.message);
    throw error;
  };
  const carrier: Carrier = new Carrier(
    {
      parcels,
      mark: (id) => marks.get(id),
      async send({ id, kind }) {
        const book = holders.get(id)!;
        let video;
        if (kind === 'video') {
          try {
            video = await videoToShare(book, id)();
          } catch (e) {
            if (e instanceof Error && e.message === TOO_BIG) return 'big';
            throw e;
          }
        }
        await put(`${id}.jpg`, await pictureToShare(book, id));
        if (!video) return 'jpg';
        const mark = EXT[video.type] ?? 'mp4';
        await put(`${id}.${mark}`, video);
        return mark;
      },
      sent: (id, mark) => void marks.set(id, mark),
      fetch: ({ id, kind }, mark) =>
        keepFetched(
          holders.get(id)!,
          { id, kind, ext: mark },
          async (part) => {
            const path = `${me}/${id}.${part === 'video' ? mark : 'jpg'}`;
            const files = await bucket(me);
            const { data, error } = web ? await files.download(path) : await files.createSignedUrl(path, 3600);
            if (error) throw error;
            return data instanceof Blob ? data : (data as { signedUrl: string }).signedUrl;
          },
          false,
        ),
    },
    changed,
  );
  let listed = false;
  return {
    carrier,
    big: () => [...marks.values()].includes('big'),
    /** Whether every file is in the account that can be. */
    waiting: () => parcels().some((p) => p.here && !marks.has(p.id)),
    async run() {
      const wanted = parcels();
      if (!wanted.length) return;
      // Files follow a while after the journal they're in, so it looks again for as long as any are missing.
      if (!listed || wanted.some((p) => !p.here && !marks.has(p.id))) {
        const videos = new Set(wanted.filter((p) => p.kind === 'video').map((p) => p.id));
        for (const name of await listFiles(me)) {
          const [id, ext] = name.split('.');
          if (!videos.has(id) || ext !== 'jpg') marks.set(id, ext as Mark);
        }
        listed = true;
      }
      await carrier.run();
    },
  };
}

/* ---- Doing it at the right times ---- */

/** `ask` waits for someone who was here before journals were saved online to say yes. */
export type Saving = 'off' | 'ask' | 'saving' | 'saved' | 'waiting' | 'full';
let status: Saving = 'off';
const listeners = new Set<() => void>();
function say(next: Saving) {
  if (status === next) return;
  status = next;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useSaving = () => useSyncExternalStore(subscribe, () => status, (): Saving => 'off');

const PAUSE = 2000;
/** How often to look for what other devices have saved. */
const LOOK_AGAIN = 45000;
const LATEST = 5 * 60 * 1000;

type Work = { me: string; soon(wait?: number): void; now(): Promise<void>; isClean(): boolean; stop(): void };
let work: Work | undefined;

function begin(me: string, state: State | undefined): Work {
  const arrived = { together: false };
  const saver = new Saver(hereFor(me, arrived), thereFor(me), (p) => isBlank(p as Page), state);
  const files = carrierFor(me, () => tell());
  let timer: ReturnType<typeof setTimeout> | undefined;
  let due = 0;
  let wait = PAUSE;
  let running: Promise<void> | undefined;
  let failed = false;
  let over = false;

  const tell = () => {
    if (over) return;
    if (failed) say('waiting');
    else if (saver.refused.size || files.carrier.full) say('full');
    else if (running || saver.waiting || files.carrier.working || files.waiting()) say('saving');
    else say('saved');
  };
  const soon = (after = PAUSE) => {
    if (over || (timer && due <= Date.now() + after)) return;
    clearTimeout(timer);
    due = Date.now() + after;
    timer = setTimeout(() => {
      timer = undefined;
      now().catch(() => {});
    }, after);
  };
  const now = (): Promise<void> => {
    running ??= (async () => {
      tell();
      try {
        // If the journals here couldn't be read, there's nothing sound to compare.
        if (!everything().whole) throw new Error('This device isn’t saving');
        await saver.sync();
        failed = false;
        wait = PAUSE;
        if (arrived.together) {
          arrived.together = false;
          catchUp();
        }
        files.run().then(tell, (e) => console.warn('Could not list saved files', e));
      } catch (e) {
        if (over) return;
        console.warn('Could not save to the account', e);
        failed = true;
        wait = Math.min(wait * 2, LATEST);
        soon(wait);
        throw e;
      } finally {
        running = undefined;
        tell();
      }
      if (saver.waiting) soon();
    })();
    return running;
  };

  const stopHearing = onChange(() => {
    if (!saver.waiting) return;
    touched = Date.now();
    // While it keeps failing, writing doesn't make it try any sooner.
    soon(failed ? wait : PAUSE);
    tell();
  });
  const back = () => soon(0);
  const look = setInterval(() => (!web || document.visibilityState === 'visible') && !failed && soon(0), LOOK_AGAIN);
  const awake = AppState.addEventListener('change', (s) => s === 'active' && back());
  if (web) window.addEventListener('online', back);
  return {
    me,
    soon,
    now,
    isClean: () => !saver.waiting && !saver.refused.size && !files.waiting() && !files.big(),
    stop() {
      over = true;
      saver.stop();
      files.carrier.stop();
      clearTimeout(timer);
      clearInterval(look);
      stopHearing();
      awake.remove();
      if (web) window.removeEventListener('online', back);
    },
  };
}

/** When something was last changed here by the reader. */
let touched = 0;
/** Waits for a pause in the writing, so a journal isn't drawn afresh under someone's hands. */
async function pause() {
  for (let i = 0; i < 40 && Date.now() - touched < 1500; i++) await new Promise((r) => setTimeout(r, 750));
}

/** Only one tab does the saving; the others hand it their writing through the browser. The rest wait here for their turn. */
const inOneTab = (me: string, does: () => Promise<void>, until: Promise<void>, signal: AbortSignal) =>
  web && navigator.locks ? navigator.locks.request(`papyr-saving-${me}`, { signal }, async () => (await refreshHere(), await does(), await until)).catch(() => {}) : does();

/** The name and shelves of whoever was here before are theirs, not the next person's. */
function clearLibrary() {
  const { reader } = everything();
  const { sounds, music, ambience, slimMenu, welcomedAt } = reader;
  amend({ shelves: [], reader: { name: '', since: Date.now(), sounds, music, ambience, slimMenu, welcomedAt } });
}

let halt = () => {};
let current: string | undefined;
function follow() {
  const account = currentAccount();
  const { reader, books, whole } = everything();
  if (account) {
    if (reader.saved && reader.saved !== account.id) clearLibrary();
    setOwner(account.id);
    // Until now Papyr promised that journals stayed on the device, so nobody's are sent without a word.
    if (whole && everything().reader.online === undefined && (justSignedIn() || !books.some((b) => !b.draft))) amend({ reader: { ...everything().reader, online: true } });
  }
  const { online } = everything().reader;
  const me = account && online ? account.id : undefined;
  if (me === current) {
    if (!me) say(account && online === undefined ? 'ask' : 'off');
    return;
  }
  halt();
  current = me;
  if (!me) return say(account && online === undefined ? 'ask' : 'off');
  say('saving');
  let end = () => {};
  const until = new Promise<void>((resolve) => (end = resolve));
  const waiting = new AbortController();
  let over = false;
  halt = () => {
    over = true;
    waiting.abort();
    work?.stop();
    work = undefined;
    end();
    halt = () => {};
  };
  // Another tab is doing it, as far as this one knows.
  const idle = setTimeout(() => !over && !work && say('saved'), 3000);
  inOneTab(
    me,
    async () => {
      clearTimeout(idle);
      const state = await loadState(me);
      if (over) return;
      work = begin(me, state);
      work.now().catch(() => {});
    },
    until,
    waiting.signal,
  );
}

let started = false;
/** Called once, when Papyr opens. */
export async function startSaving() {
  if (started) return;
  started = true;
  await ready;
  follow();
  onAccount(follow);
  let online = everything().reader.online;
  onChange(() => {
    if (everything().reader.online === online) return;
    online = everything().reader.online;
    follow();
  });
}

export const setOnline = (online: boolean) => amend({ reader: { ...everything().reader, online } });

/** Whether everything here has reached the account, photos and all. A tab that isn't doing the saving can't tell. */
export const allSaved = () => !!work?.isClean();

/** Logs out, and puts that account's journals out of sight. They stay on this device, for when it signs in again. */
export async function leaveAccount() {
  const me = currentAccount()?.id;
  if (work) await Promise.race([work.now().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  await logOut();
  if (everything().reader.saved === me) clearLibrary();
  setOwner(null);
}

/** Before an account is deleted: takes its files off the server, which won't delete an account that still has some. */
export async function removeSaved(me: string) {
  halt();
  current = undefined;
  const names = await listFiles(me);
  const files = await bucket(me);
  for (let i = 0; i < names.length; i += 1000) {
    const { error } = await files.remove(names.slice(i, i + 1000).map((n) => `${me}/${n}`));
    if (error) throw error;
  }
}
/** The account wasn't deleted after all, so saving goes on. */
export const resumeSaving = () => follow();
/** After it's deleted: the journals here are this device's own again. */
export function disown(me: string) {
  const { books, reader } = everything();
  const own = <T extends { saved?: string }>({ saved, ...rest }: T) => (saved === me ? rest : { ...rest, saved }) as T;
  amend({ books: books.map((b) => (b.saved === me ? own(b) : b)), reader: { ...own(reader), online: undefined } });
  setOwner(null);
}
