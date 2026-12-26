import Constants from 'expo-constants';
import { Platform, Share } from 'react-native';

import { server } from '@/lib/account';
import { makeEdition, type Edition } from '@/lib/edition';
import type { Book, Media, Page } from '@/lib/model';
import { disown, removeSaved, resumeSaving } from '@/lib/saved';
import { BUCKET, pictureName, readShared, songName, videoName } from '@/lib/shared';
import { removeJournalFiles } from '@/lib/together-files';
import { booksTogether, forgetLink, linkBook, pictureToShare, setTogether, songToShare, videoToShare } from '@/lib/store';

const OFFLINE = 'Papyr couldn’t connect. Check your internet and try again.';
const FULL = 'This account has shared as much as it can hold. Stop sharing a journal you no longer need, then try again.';
const NO_MUSIC = 'The music couldn’t be sent. Try again, choose another song, or take it off.';
const NOT_YOURS = 'This journal was shared from another account. Log in with that one to change its link.';

function check(error: { message: string } | null) {
  if (!error) return;
  console.warn('The server refused', error.message);
  // The server's own limits; see supabase/migrations/20261226010000_sharing_limits.sql.
  if (/sharing_limit|row-level security/i.test(error.message)) throw new Error(FULL);
  throw new Error(/network|fetch/i.test(error.message) ? OFFLINE : 'Something went wrong. Try again in a moment.');
}

type LinkKind = 'j' | 'w' | 'write';
/** The address a friend opens: `j` to read a copy, `w` to write in the journal itself, `write` to start their own copy of a guided one. While developing it is this computer's, which only works on the same Wi-Fi. */
export function linkUrl(link: string, kind: LinkKind = 'j'): string {
  const host = Constants.expoConfig?.hostUri;
  const site = process.env.EXPO_PUBLIC_SITE_URL || (Platform.OS === 'web' ? window.location.origin : __DEV__ && host ? `http://${host}` : '');
  if (!site) throw new Error('Sharing by link isn’t set up yet.');
  return `${site}/${kind}/${link}`;
}

/** Where files are kept on this phone is nobody else's business, and a covered-up photo isn't shared. */
function cleaned(edition: Edition): Edition {
  const bare = ({ id, kind, width, height }: Media): Media => ({ id, kind, width, height, uri: '' });
  const { cover, song } = edition;
  const photo = cover?.photo && !cover.art ? bare(cover.photo) : undefined;
  return { ...edition, media: edition.media.map(bare), cover: cover && { ...cover, photo }, song: song && { ...song, uri: '' } };
}

/** Whether this account made the link. One made by another account that still works can't be touched, or quietly left up. */
const isMine = async (link: string) => {
  const { data: signedIn } = await server().auth.getSession();
  if (!signedIn.session) throw new Error('Sign in first, with the account you shared this journal from.');
  const { data, error } = await server().from('editions').select('id').eq('id', link).maybeSingle();
  check(error);
  if (!data && (await readShared(link).catch(() => Promise.reject(new Error(OFFLINE))))) throw new Error(NOT_YOURS);
  return !!data;
};
const filesOf = async (link: string) => {
  const { data, error } = await server().storage.from(BUCKET).list(link, { limit: 1000 });
  check(error);
  return (data ?? []).map((f) => f.name);
};
const removeFiles = async (link: string, names: string[]) => {
  if (names.length) check((await server().storage.from(BUCKET).remove(names.map((n) => `${link}/${n}`))).error);
};

/** Puts a copy of the chosen pages online and returns its link. Sharing again renews the copy behind the same link. */
export async function publishBook(book: Book, pages: Page[], author: string, progress: (done: number, total: number) => void): Promise<string> {
  linkUrl(''); // Nothing goes online unless there's an address to read it at.
  const edition = cleaned(makeEdition(book, pages, author));
  const pictures = [...edition.media, ...(edition.cover?.photo ? [edition.cover.photo] : [])];
  const wanted = new Map<string, () => Promise<{ body: ArrayBuffer; type: string }>>();
  for (const m of pictures) {
    wanted.set(pictureName(m.id), () => pictureToShare(book.id, m.id));
    if (m.kind === 'video') wanted.set(videoName(m.id), videoToShare(book.id, m.id));
  }

  const { song } = book;
  if (song) wanted.set(songName(song.id), () => songToShare(song));

  let link = book.link;
  if (!link || !(await isMine(link))) {
    const { data, error } = await server().from('editions').insert({ edition: null }).select('id').single();
    check(error);
    link = data!.id as string;
    linkBook(book.id, link);
  }

  // The new files go up before the pages that show them, so nobody reads a copy with holes in it.
  const there = await filesOf(link);
  const missing = [...wanted].filter(([name]) => !there.includes(name));
  for (const [i, [name, read]] of missing.entries()) {
    progress(i, missing.length);
    const { body, type } = await read();
    const { error } = await server().storage.from(BUCKET).upload(`${link}/${name}`, body, { contentType: type, cacheControl: '300' });
    // A server that hasn't been told of music refuses it; see supabase/migrations/20261226070000_music.sql.
    if (error && song && name === songName(song.id) && !/network|fetch/i.test(error.message)) {
      console.warn('The server refused the music', error.message);
      throw new Error(NO_MUSIC);
    }
    check(error);
  }
  check((await server().from('editions').update({ edition, updated_at: new Date().toISOString() }).eq('id', link).select('id').single()).error);
  await removeFiles(link, there.filter((name) => !wanted.has(name)));
  return link;
}

/** Takes a shared copy down. The link stops working at once. */
export async function unpublishBook(bookId: string, link: string) {
  if (await isMine(link)) {
    check((await server().from('editions').update({ edition: null }).eq('id', link)).error);
    await removeFiles(link, await filesOf(link));
    check((await server().from('editions').delete().eq('id', link)).error);
  }
  linkBook(bookId, undefined);
}

/**
 * Deletes the account and everything it put online. Journals on this phone are kept.
 * Shared files go first: the server refuses to delete an account that still owns any. If it stops halfway, it can be run again.
 */
export async function deleteAccount() {
  const { data, error } = await server().from('editions').select('id');
  check(error);
  for (const { id } of data ?? []) {
    await removeFiles(id, await filesOf(id));
    check((await server().from('editions').delete().eq('id', id)).error);
    forgetLink(id);
  }
  const { data: started, error: unknown } = await server().rpc('my_journals');
  // A server that has never been told of journals written together holds no files for them.
  if (unknown?.code !== 'PGRST202') check(unknown);
  for (const id of (started as string[] | null) ?? []) await removeJournalFiles(id);
  const me = (await server().auth.getSession()).data.session?.user.id;
  try {
    if (me) await removeSaved(me);
    check((await server().rpc('delete_account')).error);
  } catch (e) {
    resumeSaving();
    throw e;
  }
  if (me) disown(me);
  // Journals written with others went from the server with the account, or go on without it. The copies here are kept.
  for (const { id, together } of booksTogether()) if (together?.me === me) setTogether(id, undefined);
  // The account is already gone, so all that's left is to forget the session here.
  await server().auth.signOut({ scope: 'local' }).catch(() => {});
}

/** Hands a link to the phone's share sheet. A browser copies it, and answers whether it could: some only allow that straight after a tap. */
export async function sendLink(link: string, title: string, kind: LinkKind = 'j'): Promise<boolean> {
  const url = linkUrl(link, kind);
  if (Platform.OS === 'web') return navigator.clipboard.writeText(url).then(() => true, () => false);
  await Share.share(Platform.OS === 'ios' ? { url } : { message: url, title }, { dialogTitle: kind === 'w' ? `Invite someone to ${title}` : `Share ${title}` });
  return true;
}
