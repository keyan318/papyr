import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import EXERCISES from '@/lib/exercises.json';

type Exercise = [name: string, group: string, gear: string];
const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Stretching'];

/** Every exercise there is, over the whole desk. The list comes from Free Exercise DB, which is in the public domain. */
export function Picker({ recent, onPick, onClose }: { recent: string[]; onPick: (name: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);

  const wanted = search.toLowerCase().split(/\s+/).filter(Boolean);
  const all = EXERCISES as Exercise[];
  const found = all.filter(([name, g, gear]) => (!group || g === group) && wanted.every((w) => `${name} ${g} ${gear}`.toLowerCase().includes(w)));
  // The plainest match comes first: "squat" should find Barbell Squat before Barbell Squat To A Bench.
  if (wanted.length) found.sort((a, b) => a[0].length - b[0].length);
  const own = search.trim().slice(0, 80);
  const known = all.some(([name]) => name.toLowerCase() === own.toLowerCase());
  const row = (name: string, about: string) => (
    <li key={name}>
      <button type="button" onClick={() => onPick(name)}>
        <strong>{name}</strong>
        {about && <span>{about}</span>}
      </button>
    </li>
  );
  return createPortal(
    <dialog ref={dialog} className="bk-picker" aria-label="Choose an exercise" data-no-turn onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
      <div className="bk-picker-in">
        <div className="bk-picker-top">
          <input type="search" value={search} placeholder="Search exercises" aria-label="Search exercises" autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value)} />
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <div className="bk-groups">
          {GROUPS.map((g) => (
            <button key={g} type="button" aria-pressed={g === group} onClick={() => setGroup(g === group ? null : g)}>
              {g}
            </button>
          ))}
        </div>
        <ul key={`${search}${group}`}>
          {own && !known && row(own, 'Add it as your own')}
          {!own && !group && recent.length > 0 && (
            <>
              <li className="bk-picker-head">Done before</li>
              {recent.map((name) => row(name, ''))}
              <li className="bk-picker-head">All exercises</li>
            </>
          )}
          {found.slice(0, 150).map(([name, g, gear]) => row(name, [g, gear].filter(Boolean).join(', ')))}
          {found.length > 150 && <li className="bk-picker-head">Search to see the other {found.length - 150}</li>}
        </ul>
      </div>
    </dialog>,
    document.querySelector('.bk-desk') ?? document.body,
  );
}

const NO_WEIGHT = new Set((EXERCISES as Exercise[]).filter(([, , gear]) => gear === 'body weight').map(([name]) => name));
/** Whether an exercise is done with nothing but your own weight. */
export const isBodyweight = (name: string) => NO_WEIGHT.has(name);
