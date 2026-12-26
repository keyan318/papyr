import { describeSong, SONG_TYPES, type PickedSong } from '@/lib/song';

const choose = () =>
  new Promise<File | undefined>((resolve) => {
    // The endings are named too, because some browsers don't count every kind as sound.
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: `audio/*,${Object.keys(SONG_TYPES).map((e) => `.${e}`).join()}` });
    input.oncancel = () => resolve(undefined);
    input.onchange = () => resolve(input.files?.[0]);
    input.click();
  });

const plays = (file: Blob) =>
  new Promise<boolean>((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (can: boolean) => {
      clearTimeout(late);
      URL.revokeObjectURL(url);
      resolve(can);
    };
    // One that's only slow to open is given the benefit of the doubt.
    const late = setTimeout(() => done(true), 5000);
    audio.onloadedmetadata = () => done(true);
    audio.onerror = () => done(false);
    audio.preload = 'metadata';
    audio.src = url;
  });

/** Asks for a song from this device. Undefined if they changed their mind. */
export async function pickSong(): Promise<PickedSong | undefined> {
  const file = await choose();
  if (!file) return undefined;
  const about = describeSong(file.name, file.type, file.size);
  const from = new Blob([file], { type: SONG_TYPES[about.ext] });
  if (!(await plays(from))) throw new Error('This browser can’t play that song. It may be damaged, or locked by the shop it came from.');
  return { ...about, from };
}
