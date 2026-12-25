import '@/components/landing/landing.css';
import './tour.css';

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';

import { Bust } from '@/components/landing/bust';
import { file } from '@/components/landing/cover';
import { Covers } from '@/components/landing/covers';
import { Guides } from '@/components/landing/guides';
import { Mascot } from '@/components/landing/mascot';
import { Opening } from '@/components/landing/opening';
import { Places } from '@/components/landing/places';
import { Reading } from '@/components/landing/reading';
import { Share } from '@/components/landing/share';
import { createStory } from '@/components/landing/story';
import { LEAVES, STALK } from '@/lib/papyr-mark';

/** The front page asks for its typefaces by the names the app itself gives them, which a web view doesn't know. */
const FACES: Record<string, unknown> = {
  YoungSerif_400Regular: require('@expo-google-fonts/young-serif/400Regular/YoungSerif_400Regular.ttf'),
  HankenGrotesk_400Regular: require('@expo-google-fonts/hanken-grotesk/400Regular/HankenGrotesk_400Regular.ttf'),
  HankenGrotesk_500Medium: require('@expo-google-fonts/hanken-grotesk/500Medium/HankenGrotesk_500Medium.ttf'),
  HankenGrotesk_600SemiBold: require('@expo-google-fonts/hanken-grotesk/600SemiBold/HankenGrotesk_600SemiBold.ttf'),
  Caveat_700Bold: require('@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf'),
  EBGaramond_700Bold: require('@expo-google-fonts/eb-garamond/700Bold/EBGaramond_700Bold.ttf'),
  CourierPrime_700Bold: require('@expo-google-fonts/courier-prime/700Bold/CourierPrime_700Bold.ttf'),
};
let named = false;
function nameFaces() {
  if (named) return;
  named = true;
  for (const [name, face] of Object.entries(FACES)) document.fonts.add(new FontFace(name, `url("${file(face)}")`, { display: 'swap' }));
}

/** Scenes dark enough for the phone's clock to be white over them. */
const DARK = ['guides', 'places', 'share'];

const CALM = '(prefers-reduced-motion: reduce)';
const watchCalm = (changed: () => void) => {
  const query = window.matchMedia(CALM);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

type Props = {
  /** Room to leave for the clock and the home bar. */
  top: number;
  bottom: number;
  /** Told whether the scene behind the clock is dark. */
  dark: (on: boolean) => void;
  start: () => void;
  /** For someone who came to see it again. */
  close?: () => void;
};

/** What Papyr does, shown with the website's own scenes. The way on is at the end, so everyone sees what's inside first. */
export function Tour({ top, bottom, dark, start, close }: Props) {
  const calm = useSyncExternalStore(watchCalm, () => window.matchMedia(CALM).matches, () => false);
  const [story] = useState(createStory);
  const [{ scene, passing, ending }, setAt] = useState({ scene: 'opening', passing: false, ending: false });
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(nameFaces, []);
  useEffect(() => (scroller.current ? story.start(scroller.current, calm, setAt) : undefined), [story, calm]);
  const tell = useEffectEvent((on: boolean) => dark(on));
  const isDark = DARK.includes(scene);
  useEffect(() => tell(isDark), [isDark]);

  return (
    <div className="onb-tour">
      <div className={`lp is-tour ${calm ? 'is-calm' : ''}`} data-at={scene} style={{ '--inset': `${top}px`, '--foot': `${bottom}px` } as CSSProperties}>
        <header className={`lp-top ${passing ? 'is-bar' : ''}`}>
          <button type="button" className="lp-logo" aria-label="Papyr, back to the top" onClick={() => story.go('opening', 0, !calm)}>
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <path d={LEAVES.join('') + STALK} fill="currentColor" />
            </svg>
          </button>
          {close && (
            <button type="button" className="lp-close" onClick={close}>
              Close
            </button>
          )}
        </header>
        <div className="lp-scroll" ref={scroller}>
          <main>
            <Opening story={story} download={<p>Scroll down to look inside.</p>} />
            <Covers story={story} />
            <Guides story={story} still={calm} />
            <Places story={story} still={calm} />
            <Reading story={story} />
            <Share />
          </main>
          <footer className="lp-finish" data-scene="finish">
            <div className="lp-last">
              <Bust />
              <div>
                <h2>Your first page is waiting</h2>
                <p>Answer a few questions, and Papyr will suggest journals that suit you.</p>
                <div className="lp-get">
                  <button type="button" className="lp-button" onClick={start}>
                    Get started
                  </button>
                </div>
              </div>
            </div>
          </footer>
        </div>
        {!calm && <Mascot story={story} scene={passing || ending ? 'finish' : scene} />}
      </div>
    </div>
  );
}
