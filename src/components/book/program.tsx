import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Picker } from '@/components/book/exercise-picker';
import { Amount, useTyped } from '@/components/book/fields';
import { Icon } from '@/components/book/icons';
import { OWN_PROGRAM, PROGRAMS, type Place } from '@/lib/programs';
import { MOST_DAYS, MOST_LIFTS, type Plan, type PlanDay, type PlanLift } from '@/lib/trackers';

function Words({ value, label, most, className, onChange }: { value: string; label: string; most: number; className: string; onChange: (v: string) => void }) {
  const [text, type] = useTyped(value, onChange);
  return <input className={className} value={text} maxLength={most} aria-label={label} autoComplete="off" onChange={(e) => type(e.target.value)} />;
}

const swap = <T,>(all: T[], i: number, now: T) => all.map((x, k) => (k === i ? now : x));
const without = <T,>(all: T[], i: number) => all.filter((_, k) => k !== i);

/**
 * Choosing a program and making it your own, over the whole desk: first where you train, then which program, then what's in it.
 * One already being followed is kept with every change. A new one is only taken up when its button is pressed.
 */
export function ProgramDialog({ plan, place: from, onSave, onStart, onClose }: { plan: Plan | null; place: Place; onSave: (plan: Plan) => void; onStart: (plan: Plan) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(from);
  const [draft, setDraft] = useState(plan);
  const [following, setFollowing] = useState(!!plan);
  /** The exercise being swapped, or added when there's no `lift`. */
  const [picking, setPicking] = useState<{ day: number; lift?: number } | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => void body.current?.scrollTo(0, 0), [place, !draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next: Plan) => {
    setDraft(next);
    if (following) onSave(next);
  };
  const changeDay = (i: number, day: PlanDay) => draft && change({ ...draft, days: swap(draft.days, i, day) });
  const look = (p: Plan) => {
    setFollowing(false);
    setDraft({ name: p.name, days: p.days });
  };

  return createPortal(
    <dialog ref={dialog} className="bk-picker bk-program" aria-label="Your program" data-no-turn onClose={(e) => e.target === dialog.current && onClose()} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
      <div className="bk-picker-in">
        <div className="bk-picker-top">
          {draft ? (
            <button type="button" onClick={() => setDraft(null)}>
              {following ? 'Change program' : 'Back'}
            </button>
          ) : (
            <h2>Choose a program</h2>
          )}
          <button type="button" onClick={() => dialog.current?.close()}>
            {following && draft ? 'Done' : 'Close'}
          </button>
        </div>
        <div ref={body} className="bk-program-body">
          {draft ? (
            <>
              <Words className="bk-program-name" value={draft.name} label="Name of the program" most={60} onChange={(name) => change({ ...draft, name })} />
              <p>Swap, add or remove anything. Workouts you’ve already logged stay as they are.</p>
              {draft.days.map((day, d) => (
                <section key={d}>
                  <div className="bk-program-day">
                    <Words className="" value={day.name} label={`Name of day ${d + 1}`} most={40} onChange={(name) => changeDay(d, { ...day, name })} />
                    {draft.days.length > 1 && (
                      <button type="button" aria-label={`Remove ${day.name || `day ${d + 1}`}`} onClick={() => change({ ...draft, days: without(draft.days, d) })}>
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </div>
                  {day.lifts.map((lift, l) => (
                    <LiftRow key={`${l}${lift.name}`} lift={lift} onChange={(next) => changeDay(d, { ...day, lifts: swap(day.lifts, l, next) })} onSwap={() => setPicking({ day: d, lift: l })} onRemove={() => changeDay(d, { ...day, lifts: without(day.lifts, l) })} />
                  ))}
                  {day.lifts.length < MOST_LIFTS && (
                    <button type="button" className="bk-more" onClick={() => setPicking({ day: d })}>
                      Add exercise
                    </button>
                  )}
                </section>
              ))}
              {draft.days.length < MOST_DAYS && (
                <button type="button" className="bk-more" onClick={() => change({ ...draft, days: [...draft.days, { name: `Day ${draft.days.length + 1}`, lifts: [] }] })}>
                  Add a day
                </button>
              )}
            </>
          ) : (
            <>
              <div className="bk-places" role="radiogroup" aria-label="Where you train">
                {(['home', 'gym'] as const).map((p) => (
                  <button key={p} type="button" role="radio" aria-checked={p === place} onClick={() => setPlace(p)}>
                    {p === 'home' ? 'At home' : 'At the gym'}
                  </button>
                ))}
              </div>
              {PROGRAMS.filter((p) => p.place === place).map((p) => (
                <button key={p.name} type="button" className="bk-program-pick" onClick={() => look(p)}>
                  <strong>{p.name}</strong>
                  <span>{p.about}</span>
                  <span>{p.days.map((d) => d.name).join(', ')}</span>
                </button>
              ))}
              <button type="button" className="bk-program-pick" onClick={() => look(OWN_PROGRAM)}>
                <strong>Make your own</strong>
                <span>Start from an empty program.</span>
              </button>
            </>
          )}
        </div>
        {draft && !following && (
          <div className="bk-program-foot">
            <button type="button" className="bk-act" onClick={() => onStart(draft)}>
              Use this program
            </button>
          </div>
        )}
      </div>
      {picking && draft && (
        <Picker
          recent={[]}
          onClose={() => setPicking(null)}
          onPick={(name) => {
            const day = draft.days[picking.day];
            const was = picking.lift === undefined ? undefined : day.lifts[picking.lift];
            changeDay(picking.day, { ...day, lifts: was ? swap(day.lifts, picking.lift!, { ...was, name }) : [...day.lifts, { name, sets: 3, goal: '8–12' }] });
            setPicking(null);
          }}
        />
      )}
    </dialog>,
    document.querySelector('.bk-desk') ?? document.body,
  );
}

function LiftRow({ lift, onChange, onSwap, onRemove }: { lift: PlanLift; onChange: (lift: PlanLift) => void; onSwap: () => void; onRemove: () => void }) {
  return (
    <div className="bk-program-lift">
      <button type="button" className="bk-program-swap" aria-label={`Swap ${lift.name}`} onClick={onSwap}>
        {lift.name}
        <Icon name="chevron" size={13} />
      </button>
      <span>
        <Amount value={lift.sets ? String(lift.sets) : ''} whole most={20} label={`Sets of ${lift.name}`} onChange={(v) => onChange({ ...lift, sets: Number(v) })} />
        sets of
        <Words className="bk-amount is-goal" value={lift.goal} label={`Reps of ${lift.name}, or seconds, such as 30 sec`} most={12} onChange={(goal) => onChange({ ...lift, goal })} />
        <button type="button" aria-label={`Remove ${lift.name}`} onClick={onRemove}>
          <Icon name="close" size={16} />
        </button>
      </span>
    </div>
  );
}
