/** The music a journal is sent with. Only kinds that every phone and browser can play are taken. */
import type { Song } from './model';

export const SONG_TYPES: Record<Song['ext'], string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav' };
const LARGEST_SONG = 20 * 1024 * 1024;

/** A song that's been chosen but not kept yet: where it is on a phone, or the file itself in a browser. */
export type PickedSong = Pick<Song, 'name' | 'ext'> & { from: string | Blob };

/** Its title and kind, or an error that says why it can't be used. */
export function describeSong(fileName: string, type: string, size: number): Pick<Song, 'name' | 'ext'> {
  const dot = fileName.lastIndexOf('.');
  const kinds = Object.keys(SONG_TYPES) as Song['ext'][];
  const ending = fileName.slice(dot + 1).toLowerCase();
  // Android may give a file without its ending.
  const ext = kinds.find((k) => dot >= 0 && k === ending) ?? kinds.find((k) => SONG_TYPES[k] === type);
  if (!ext) throw new Error('Papyr can’t play that kind of file. Choose an MP3, M4A, AAC or WAV.');
  if (size > LARGEST_SONG) throw new Error('That song is over 20 MB, which is too big to send. An MP3 or M4A is usually much smaller.');
  return { name: (ending === ext ? fileName.slice(0, dot) : fileName).trim().slice(0, 100) || 'Music', ext };
}
