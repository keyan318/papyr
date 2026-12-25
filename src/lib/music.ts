import { makeLoop } from '@/lib/loop';

/** The lyre under Marcus's questions; see scripts/make-music.mjs. */
const lyre = makeLoop(require('@/assets/sounds/lyre.m4a'), 0.55);

export const playMusic = lyre.play;
export const stopMusic = lyre.stop;
