import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/**
 * Turns the leaves of a book, by command or under the finger.
 * `at` is the leaf on top; `pos` is where the turn has got to. Give every drawn leaf to `hold`, and `stage` the element they lie in.
 */
export function usePageTurn(total: number) {
  const [at, setAt] = useState(0);
  const pos = useRef(0);
  const frame = useRef(0);
  const leaves = useRef(new Map<number, HTMLDivElement>());
  const stage = useRef<HTMLDivElement>(null);

  const paint = useCallback(() => {
    leaves.current.forEach((el, k) => {
      const p = clamp(pos.current - k, 0, 1);
      const above = clamp(pos.current - (k - 1), 0, 1);
      // A resting page has no transform at all, which keeps its text crisp and its caret true.
      el.style.transform = p === 0 ? 'none' : `perspective(1600px) rotateY(${-180 * p}deg)`;
      el.style.visibility = p === 1 ? 'hidden' : 'visible';
      el.dataset.face = p < 0.5 ? 'front' : 'back';
      const own = p < 0.5 ? p * 0.44 : 0;
      const shadow = above < 0.1 ? above * 2.6 : (1 - above) * 0.29;
      el.style.setProperty('--shade', String(own + (above < 1 ? shadow : 0)));
    });
  }, []);
  useLayoutEffect(paint);

  const goTo = useCallback(
    (leaf: number, duration = 650) => {
      const next = clamp(leaf, 0, total - 1);
      if (next !== at) (document.activeElement as HTMLElement | null)?.blur();
      setAt(next);
      cancelAnimationFrame(frame.current);
      // A jump across the book is shown as one turn: the leaves between aren't drawn.
      const from = clamp(pos.current, next - 1, next + 1);
      const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration;
      const began = performance.now();
      const step = (now: number) => {
        const t = ms ? clamp((now - began) / ms, 0, 1) : 1;
        pos.current = t === 1 ? next : from + (next - from) * (1 - (1 - t) ** 3);
        paint();
        if (t < 1) frame.current = requestAnimationFrame(step);
      };
      frame.current = requestAnimationFrame(step);
    },
    [at, paint, total],
  );

  // A sideways finger drag carries the page with it. Vertical drags scroll; selected text and handles are left alone.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let start: { x: number; y: number; width: number } | null = null;
    let turning = false;
    const down = (e: TouchEvent) => {
      turning = false;
      const held = (e.target as Element).closest('[data-no-turn]');
      const t = e.touches[0];
      start = held || e.touches.length !== 1 ? null : { x: t.clientX, y: t.clientY, width: el.clientWidth };
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (!turning) {
        // Asks for the text itself: a selected picture also counts as an open selection.
        const selecting = !!window.getSelection()?.toString();
        if (Math.abs(dy) > 12 || selecting) start = null;
        else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          turning = true;
          cancelAnimationFrame(frame.current);
        }
        if (!turning) return;
      }
      if (e.cancelable) e.preventDefault();
      pos.current = clamp(at - dx / start!.width, Math.max(0, at - 1), Math.min(total - 1, at + 1));
      paint();
    };
    const up = (e: TouchEvent) => {
      if (start && turning) {
        const dx = e.changedTouches[0].clientX - start.x;
        const far = e.type === 'touchend' && Math.abs(dx) > start.width * 0.18;
        goTo(far ? at - Math.sign(dx) : at, 420);
      }
      start = null;
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
    };
  }, [at, goTo, paint, total]);

  const hold = useCallback((k: number, el: HTMLDivElement | null) => {
    if (el) leaves.current.set(k, el);
    return () => {
      leaves.current.delete(k);
    };
  }, []);

  return { at, goTo, stage, hold };
}
