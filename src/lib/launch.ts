import { useSyncExternalStore } from 'react';

let over = false;
const listeners = new Set<() => void>();

/** Called when the opening animation starts to clear, so what's underneath can come to life. */
export function endLaunch() {
  over = true;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useLaunched = () => useSyncExternalStore(subscribe, () => over, () => over);
