import type { CSSProperties } from 'react';

type Listener = (progress: number) => void;
/** The scene at the top of the window, whether it is on its way out, and whether the end of the page has come into view. */
type Whereabouts = { scene: string; passing: boolean; ending: boolean };

/**
 * Turns scrolling into animation. Every `[data-scene]` section is taller than the screen and holds its contents still
 * while it passes; how far through it we are, 0 to 1, is kept in its `--p` and given to anyone listening.
 */
export function createStory() {
  const listeners = new Map<string, Listener>();
  const shown = new Map<string, number>();
  let scroller: HTMLElement | null = null;

  const scenes = () => [...(scroller?.querySelectorAll<HTMLElement>('[data-scene]') ?? [])];

  return {
    on(id: string, listener: Listener) {
      listeners.set(id, listener);
      listener(shown.get(id) ?? 0);
      return () => void listeners.delete(id);
    },

    /** Scrolls to a scene, or part of the way through it. */
    go(id: string, progress = 0, smooth = true) {
      const scene = scenes().find((s) => s.dataset.scene === id);
      if (!scene || !scroller) return;
      scroller.scrollTo({ top: scene.offsetTop + progress * (scene.offsetHeight - scroller.clientHeight), behavior: smooth ? 'smooth' : 'instant' });
    },

    /** `calm` only keeps track of where the reader is, and animates nothing. */
    start(element: HTMLElement, calm: boolean, arrive: (at: Whereabouts) => void) {
      scroller = element;
      let frame = 0;
      let last = 0;
      let here = '';

      const draw = (time: number) => {
        // Eased towards the scroll position, so a mouse wheel's steps don't show.
        const ease = last ? 1 - Math.exp(-(time - last) / 80) : 1;
        last = time;
        const top = element.scrollTop;
        const tall = element.clientHeight;
        let moving = false;
        let current = '';
        let passing = false;
        let ending = false;
        for (const scene of scenes()) {
          const id = scene.dataset.scene!;
          const start = scene.offsetTop;
          if (start <= top + 36) {
            current = id;
            passing = calm || id === 'finish' ? top > 8 : top > start + scene.offsetHeight - tall + 1;
          }
          if (id === 'finish') ending = start < top + tall - 40;
          if (calm) {
            scene.style.removeProperty('--p');
            continue;
          }
          const length = scene.offsetHeight - tall;
          const target = length > 1 ? Math.min(1, Math.max(0, (top - start) / length)) : 0;
          const was = shown.get(id) ?? target;
          const next = Math.abs(target - was) < 0.0004 ? target : was + (target - was) * ease;
          if (next !== target) moving = true;
          if (next !== shown.get(id)) {
            shown.set(id, next);
            scene.style.setProperty('--p', next.toFixed(4));
            listeners.get(id)?.(next);
          }
        }
        const now = `${current} ${passing} ${ending}`;
        if (here !== now) {
          here = now;
          arrive({ scene: current, passing, ending });
        }
        frame = moving ? requestAnimationFrame(draw) : 0;
        if (!moving) last = 0;
      };
      const wake = () => {
        if (!frame) frame = requestAnimationFrame(draw);
      };

      const resized = new ResizeObserver(wake);
      resized.observe(element);
      element.addEventListener('scroll', wake, { passive: true });
      wake();
      return () => {
        cancelAnimationFrame(frame);
        resized.disconnect();
        element.removeEventListener('scroll', wake);
        scroller = null;
      };
    },
  };
}
export type Story = ReturnType<typeof createStory>;

const part = (from: number, to: number) => `clamp(0, (var(--p) - ${from}) / ${(to - from).toFixed(4)}, 1)`;

/** Plays a `.lp-t` element from 0 to 1 over this part of its scene. Its CSS reads `--e`. */
export const over = (from: number, to: number, more?: Record<string, string | number>) => ({ '--t': part(from, to), ...more }) as CSSProperties;

/** Brings a `.lp-say` element in, and out again before `to`. */
export const during = (from: number, to: number) => ({ '--in': part(from, from + 0.05), '--out': to > 1 ? 0 : part(to - 0.05, to) }) as CSSProperties;
