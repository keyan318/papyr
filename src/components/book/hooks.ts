import { IS_DOM } from 'expo/dom';
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

/** Native actions get a new identity on every render; this keeps one that always calls the latest. */
export function useSteady<A extends unknown[], R>(fn: (...args: A) => R) {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}

/** How much of the loading is behind us once the journal's own code is running. */
const RUNNING = 0.5;
/** What the typefaces and pictures bring it to; the last step is drawing them. */
const FETCHED = 0.95;

/** Tells the app how much of the journal has loaded, from 0 to 1. It's 1 once drawn, in its own typefaces and pictures unless they are slow to come. */
export function useProgress(progress: (amount: number) => Promise<void>, laidOut = true) {
  const tell = useEffectEvent((amount: number) => void progress(amount));
  useEffect(() => tell(RUNNING), []);
  useEffect(() => {
    if (!laidOut) return;
    let live = true;
    // The first frame asks for the typefaces and pictures; only after that can they be counted.
    requestAnimationFrame(async () => {
      const waiting: Promise<unknown>[] = [
        ...[...document.fonts].filter((f) => f.status === 'loading').map((f) => f.loaded),
        ...[...document.querySelectorAll<HTMLImageElement>('.bk-leaf img[src]')].filter((i) => !i.complete).map((i) => i.decode()),
      ];
      let come = 0;
      const arrived = () => {
        come++;
        if (live) tell(RUNNING + (FETCHED - RUNNING) * (come / waiting.length));
      };
      // One that fails won't come later either, so it counts as done.
      const all = Promise.all(waiting.map((w) => w.then(arrived, arrived)));
      await Promise.race([all, new Promise((done) => setTimeout(done, 1500))]);
      requestAnimationFrame(() => {
        if (!live) return;
        live = false;
        tell(1);
      });
    });
    return () => {
      live = false;
    };
  }, [laidOut]);
}

const CLOSING = 'papyr-closing';
/** Asks the open pages for their last few words, before the journal is closed. Not a pretend `pagehide`, which would also hang up on everyone writing together. */
export const askForLastWords = () => window.dispatchEvent(new Event(CLOSING));
/** Calls back when the journal is being closed, or the whole page is. */
export function onLastWords(flush: () => void) {
  const events = [CLOSING, 'pagehide'];
  events.forEach((e) => window.addEventListener(e, flush));
  return () => events.forEach((e) => window.removeEventListener(e, flush));
}

/** Holds the page still around the book. */
export function useSteadyViewport() {
  useEffect(() => {
    // Stops iOS zooming in on small text when it's tapped, and scrolling the whole book under the keyboard.
    const meta = document.querySelector('meta[name=viewport]') ?? document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'viewport' }));
    const before = meta.getAttribute('content');
    // On the website the page goes on to show other screens, so only the zooming on a tap is stopped, and it's put back afterwards.
    meta.setAttribute('content', IS_DOM ? 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' : 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover');
    const pin = () => window.scrollTo(0, 0);
    window.addEventListener('scroll', pin);
    return () => {
      window.removeEventListener('scroll', pin);
      if (before) meta.setAttribute('content', before);
    };
  }, []);
}
