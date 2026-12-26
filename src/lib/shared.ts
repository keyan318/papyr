/** Reading a journal someone shared by link. Needs no account, and runs on the web server too. */
import { cleanEdition } from './clean';
import type { Edition } from './edition';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const BUCKET = 'editions';
export const pictureName = (mediaId: string) => `${mediaId}.jpg`;
export const videoName = (mediaId: string) => `${mediaId}.video`;
export const songName = (songId: string) => `${songId}.song`;
export const fileUrl = (link: string, name: string) => `${url}/storage/v1/object/public/${BUCKET}/${link}/${encodeURIComponent(name)}`;

/** The journal behind a link, or null once it's no longer shared. Throws when it can't be reached. */
export async function readShared(link: string): Promise<Edition | null> {
  if (!url || !key || !/^[0-9a-f]{32}$/.test(link)) return null;
  const res = await fetch(`${url}/rest/v1/rpc/read_edition`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ link }) });
  if (!res.ok) throw new Error(`Could not fetch the journal (${res.status})`);
  return cleanEdition(await res.json());
}
