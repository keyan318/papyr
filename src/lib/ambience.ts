import { useEffect } from 'react';

import { makeLoop } from '@/lib/loop';
import { useReader } from '@/lib/store';

const LEVEL = 0.6;
/** What each place sounds like; see scripts/make-ambience.mjs. */
const loops: Record<string, ReturnType<typeof makeLoop>> = {
  beach: makeLoop(require('@/assets/sounds/places/beach.m4a'), LEVEL),
  waterfall: makeLoop(require('@/assets/sounds/places/waterfall.m4a'), LEVEL),
  castle: makeLoop(require('@/assets/sounds/places/castle.m4a'), LEVEL),
  rome: makeLoop(require('@/assets/sounds/places/rome.m4a'), LEVEL),
  cabin: makeLoop(require('@/assets/sounds/places/cabin.m4a'), LEVEL),
  garden: makeLoop(require('@/assets/sounds/places/garden.m4a'), LEVEL),
};

/** Every screen that is somewhere, latest last. The latest is heard, so going from one to the next never cuts out. */
const asking: { place: string }[] = [];
let heard: string | undefined;

function settle() {
  const next = asking.at(-1)?.place;
  if (next === heard) return;
  if (heard) loops[heard]?.stop();
  heard = next;
  if (heard) loops[heard]?.play();
}

/** Plays the sound of a place for as long as the screen is there, unless the reader has turned it off. */
export function useAmbience(place: string | undefined) {
  const on = useReader().ambience !== false;
  useEffect(() => {
    if (!place || !on) return;
    const ask = { place };
    asking.push(ask);
    settle();
    return () => {
      asking.splice(asking.indexOf(ask), 1);
      settle();
    };
  }, [place, on]);
}
