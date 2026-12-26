import { File } from 'expo-file-system';

import { describeSong, type PickedSong } from '@/lib/song';

/** Asks for a song from the phone's files. Undefined if they changed their mind. */
export async function pickSong(): Promise<PickedSong | undefined> {
  const { canceled, result } = await File.pickFileAsync({ mimeTypes: 'audio/*' });
  return canceled ? undefined : { ...describeSong(result.name, result.type, result.size), from: result.uri };
}
