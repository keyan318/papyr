import { useState } from 'react';

import { typedAmount } from '@/lib/trackers';

/**
 * A field that keeps what's being typed to itself. What's on the page comes back a moment after each key, which would send the
 * caret to the end; so it's only taken from there when something else has changed it, such as Undo.
 */
export function useTyped(value: string, save: (text: string) => void) {
  const [{ text, seen }, set] = useState({ text: value, seen: value });
  if (value !== seen) set({ text: value, seen: value });
  return [
    value === seen ? text : value,
    (next: string) => {
      set({ text: next, seen });
      save(next);
    },
  ] as const;
}

export function Amount({ value, label, onChange, whole, most = 9999, placeholder = '0' }: { value: string; label: string; onChange: (v: string) => void; whole?: boolean; most?: number; placeholder?: string }) {
  const [text, type] = useTyped(value, onChange);
  return (
    <input
      className="bk-amount"
      value={text}
      placeholder={placeholder}
      aria-label={label}
      inputMode={whole ? 'numeric' : 'decimal'}
      enterKeyHint="next"
      autoComplete="off"
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const next = typedAmount(e.target.value);
        if (next === null || Number(next) > most || (whole && next.includes('.'))) return;
        type(next);
      }}
    />
  );
}
