import { useSyncExternalStore } from 'react';

/** Remembers, in the browser, that someone has started writing here, so the front page no longer stands in their way. +html.tsx reads it too. */
const KEY = 'papyr-in';
let came = false;
const listeners = new Set<() => void>();

/** Opened from the Home Screen or the Dock, rather than in a browser tab. */
const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

function isInside() {
  try {
    came ||= installed() || localStorage.getItem(KEY) === '1';
  } catch {}
  return came;
}

export function enter() {
  if (came) return;
  came = true;
  try {
    localStorage.setItem(KEY, '1');
  } catch {}
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const never = () => () => {};

export const useInside = () => useSyncExternalStore(subscribe, isInside, () => false);
/** False while the page is prepared on the server, and for the moment the browser takes to pick it up. */
export const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);

/**
 * `iphone` covers iPads, which call themselves Macs. `mac` is Safari on a Mac: like Safari on a phone, it may clear a site's
 * storage after a week without a visit, unless the site has been added to the Dock. `chat` is the browser inside a chat app on an iPhone.
 */
export type Visitor = 'android' | 'iphone' | 'chat' | 'mac' | 'other';
function visitor(): Visitor {
  const agent = navigator.userAgent;
  if (/Android/.test(agent)) return 'android';
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return /Safari\//.test(agent) && !/FBAN|FBAV|Instagram|Line\//.test(agent) ? 'iphone' : 'chat';
  return /Macintosh/.test(agent) && /Version\/[\d.]+ Safari\//.test(agent) ? 'mac' : 'other';
}
export const useVisitor = () => useSyncExternalStore(never, visitor, (): Visitor => 'other');
