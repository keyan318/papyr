/** The photos and videos of journals written with others, online. Only the journal's writers can reach them; see supabase/migrations. */
import { Platform } from 'react-native';

import { server } from '@/lib/account';
import { NoRoom, type Mark, type Parcel } from '@/lib/carrier';
import { pictureName, videoName } from '@/lib/shared';
import { keepFetched, pictureToShare, TOO_BIG, videoToShare } from '@/lib/store';

const files = () => server().storage.from('together');

async function put(path: string, { body, type }: { body: ArrayBuffer; type: string }) {
  const { error } = await files().upload(path, body, { contentType: type, cacheControl: '31536000' });
  // It got there last time, and the reply was lost.
  if (!error || /already exists|duplicate/i.test(error.message)) return;
  if (/row-level security/i.test(error.message)) throw new NoRoom(error.message);
  throw error;
}

const MARKS: Record<string, Mark> = { 'video/webm': 'webm', 'video/3gpp': '3gp' };

/** Files on their way. Opening a journal takes over from whatever was carrying its files, and shouldn't start them again. */
const underWay = new Map<string, Promise<unknown>>();
function once<T>(key: string, work: () => Promise<T>): Promise<T> {
  if (!underWay.has(key)) underWay.set(key, work().finally(() => underWay.delete(key)));
  return underWay.get(key) as Promise<T>;
}

/** Sends a photo at page size, without hidden details such as where it was taken, or a video as it is with its first picture. */
export const sendFile = (journal: string, bookId: string, { id, kind }: Parcel): Promise<Mark> =>
  once(`send ${journal}/${id}`, async () => {
    let video;
    if (kind === 'video') {
      try {
        video = await videoToShare(bookId, id)();
      } catch (e) {
        if (e instanceof Error && e.message === TOO_BIG) return 'big';
        throw e;
      }
    }
    await put(`${journal}/${pictureName(id)}`, await pictureToShare(bookId, id));
    if (!video) return 'jpg';
    await put(`${journal}/${videoName(id)}`, video);
    return MARKS[video.type] ?? 'mp4';
  });

export const fetchFile = (journal: string, bookId: string, { id, kind }: Parcel, mark: Mark) =>
  once(`fetch ${bookId}/${id}`, () =>
    keepFetched(bookId, { id, kind, ext: mark }, async (part) => {
      const path = `${journal}/${part === 'video' ? videoName(id) : pictureName(id)}`;
      if (Platform.OS === 'web') {
        const { data, error } = await files().download(path);
        if (error) throw error;
        return data;
      }
      const { data, error } = await files().createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    }),
  );

/** Takes down everything a journal holds. Only whoever started it can. */
export async function removeJournalFiles(journal: string) {
  for (;;) {
    const { data, error } = await files().list(journal, { limit: 1000 });
    if (error) {
      // The server has never held any.
      if (/bucket not found/i.test(error.message)) return;
      throw error;
    }
    if (!data.length) return;
    const { data: gone, error: refused } = await files().remove(data.map((f) => `${journal}/${f.name}`));
    if (refused) throw refused;
    // Asked again for any beyond the first thousand, unless nothing would go.
    if (!gone.length) return;
  }
}
