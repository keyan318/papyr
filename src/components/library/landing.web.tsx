import '@/components/landing/landing.css';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { file } from '@/components/landing/cover';
import { Covers } from '@/components/landing/covers';
import { Finish } from '@/components/landing/finish';
import { Guides } from '@/components/landing/guides';
import { Mascot } from '@/components/landing/mascot';
import { Music } from '@/components/landing/music';
import { Opening } from '@/components/landing/opening';
import { Places } from '@/components/landing/places';
import { Reading } from '@/components/landing/reading';
import { Share } from '@/components/landing/share';
import { Start, StartShort, Steps } from '@/components/landing/start';
import { createStory } from '@/components/landing/story';
import { Templates } from '@/components/landing/templates';
import { Together } from '@/components/landing/together';
import { LEAVES, STALK } from '@/lib/papyr-mark';

const WORDMARK = file(require('@/assets/images/papyr-wordmark.png'));
const PARTS = [
  ['covers', 'Covers'],
  ['together', 'Together'],
  ['templates', 'Templates'],
  ['guides', 'Guided'],
  ['places', 'Places'],
  ['reading', 'PDFs'],
  ['share', 'Sharing'],
  ['music', 'Music'],
];

const CALM = '(prefers-reduced-motion: reduce)';
const watchCalm = (changed: () => void) => {
  const query = window.matchMedia(CALM);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};
/** For people who've asked for less motion, the page is laid out plainly and nothing follows the scroll. */
const useCalm = () => useSyncExternalStore(watchCalm, () => window.matchMedia(CALM).matches, () => false);

/** The website's front door, for people who haven't started writing yet. */
export function Landing() {
  const calm = useCalm();
  const [story] = useState(createStory);
  const [{ scene, passing, ending }, setAt] = useState({ scene: 'opening', passing: false, ending: false });
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    // Arrow keys and the space bar scroll the page from the start.
    element.focus({ preventScroll: true });
    return story.start(element, calm, setAt);
  }, [story, calm]);

  return (
    <div className={`lp ${calm ? 'is-calm' : ''}`} data-at={scene}>
      <header className={`lp-top ${passing ? 'is-bar' : ''}`}>
        <button type="button" className="lp-logo" aria-label="Papyr, back to the top" onClick={() => story.go('opening', 0, !calm)}>
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <path d={LEAVES.join('') + STALK} fill="currentColor" />
          </svg>
          <span style={{ maskImage: `url("${WORDMARK}")`, WebkitMaskImage: `url("${WORDMARK}")` }} />
        </button>
        <nav aria-label="Features">
          {PARTS.map(([id, name]) => (
            <button key={id} type="button" aria-current={scene === id || undefined} onClick={() => story.go(id, 0, !calm)}>
              {name}
            </button>
          ))}
        </nav>
        <StartShort />
      </header>
      <div className="lp-scroll" ref={scroller} tabIndex={-1}>
        <main>
        <Opening story={story} download={<Start />} />
        <Covers story={story} />
        <Together />
        <Templates story={story} still={calm} />
        <Guides story={story} still={calm} />
        <Places story={story} still={calm} />
        <Reading story={story} />
        <Share />
        <Music />
        </main>
        <Finish download={<Start />} />
      </div>
      <Steps />
      {!calm && <Mascot story={story} scene={passing || ending ? 'finish' : scene} />}
    </div>
  );
}
