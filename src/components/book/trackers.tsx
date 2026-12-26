import { Node, type Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { createContext, use, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';

import { isBodyweight, Picker } from '@/components/book/exercise-picker';
import { Amount, useTyped } from '@/components/book/fields';
import { Icon } from '@/components/book/icons';
import { insertPicturesAt, PictureContext } from '@/components/book/picture';
import { ProgramDialog } from '@/components/book/program';
import type { DocNode, Media, Page, Placed } from '@/lib/model';
import { guessLanguage, paint, pieces } from '@/lib/paint-code';
import type { Place } from '@/lib/programs';
import { BLANK, classOf, dateOf, dayOf, draw, EFFORTS, hasCalendar, isDay, isDone, isTimed, LANGUAGES, lastDone, liftsOf, linesOf, logsIn, LONGEST_CODE, monthDays, monthName, nextDay, paceOf, planIn, planOf, runsIn, setOut, trackerText, weeksOf, type FarUnit, type Lift, type Sport, type Tracker, type WeightUnit } from '@/lib/trackers';

type LogTools = {
  /** The page this is on, and every page of the journal, for what depends on the others. */
  page: Page | null;
  pages: Page[];
  pickMedia: (pageId: string, kind: Media['kind']) => Promise<Placed[]>;
  goToPage: (pageId: string) => void;
};
export const LogContext = createContext<LogTools>({ page: null, pages: [], pickMedia: async () => [], goToPage: () => {} });

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <span className="bk-either" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={o === value} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </span>
  );
}

/** Takes a tracker off the page. Undo brings it back. */
function remove({ editor, getPos, node }: ReactNodeViewProps) {
  const pos = getPos();
  if (pos !== undefined) editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
}

/** The day at the top of a log, which can be changed, its unit, and the way to be rid of it. */
function LogTop({ day, onDay, onRemove, what, children }: { day: string; onDay: (day: string) => void; onRemove: () => void; what: string; children: ReactNode }) {
  return (
    <div className="bk-log-top">
      <label className="bk-log-when">
        <span>{dateOf(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
        <Icon name="chevron" size={13} />
        <input type="date" value={day} max={dayOf(new Date())} aria-label={`Day of the ${what}`} onChange={(e) => isDay(e.target.value) && onDay(e.target.value)} onClick={(e) => e.currentTarget.showPicker?.()} />
      </label>
      {children}
      <button type="button" className="bk-log-x" aria-label={`Remove this ${what}`} onClick={onRemove}>
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}

const useDay = (day: unknown) => {
  const { page } = use(LogContext);
  return isDay(day) ? day : dayOf(page && trackedYet(page) ? new Date(page.createdAt) : new Date());
};
const trackedYet = (page: Page) => !!page.doc?.content?.some((n) => trackerText(n));

/* ---- Workouts ---- */

function WorkoutView(props: ReactNodeViewProps) {
  const { node, updateAttributes } = props;
  const { page, pages, goToPage } = use(LogContext);
  const [picking, setPicking] = useState(false);
  const unit = node.attrs.unit as WeightUnit;
  const lifts = liftsOf(node.attrs.lifts);
  const day = useDay(node.attrs.day);
  const before = logsIn(pages, 'gym');
  const recent = [...new Set(before.toReversed().flatMap((l) => liftsOf(l.node.attrs?.lifts).map((x) => x.name)))].slice(0, 8);

  // Until something's been done, another day of the program can take this one's place.
  const plan = planIn(pages);
  const days = plan?.days.filter((d) => d.lifts.length) ?? [];
  const waiting = !lifts.some(isDone);
  const next = plan && days.length ? plan.days[nextDay(plan, before, page?.id ?? '')] : undefined;
  const front = pages.find(hasCalendar);

  const save = (next: Lift[]) => updateAttributes({ lifts: JSON.stringify(next), day });
  const change = (i: number, lift: Lift) => save(lifts.map((l, k) => (k === i ? lift : l)));
  return (
    <>
      <LogTop day={day} what="workout" onDay={(d) => updateAttributes({ day: d })} onRemove={() => remove(props)}>
        <Choice label="Weights in" options={['kg', 'lb'] as const} value={unit} onChange={(u) => updateAttributes({ unit: u })} />
      </LogTop>
      {node.attrs.part && lifts.length > 0 && !waiting && <div className="bk-part">{node.attrs.part}</div>}
      {waiting && days.length > 0 && (
        <div className="bk-parts" role="group" aria-label={`Days of ${plan?.name}`}>
          <span>{lifts.length ? 'Today' : 'Pick today’s workout'}</span>
          {days.map((d, i) => (
            <button key={i} type="button" aria-pressed={lifts.length ? d.name === node.attrs.part : undefined} className={!lifts.length && d === next ? 'is-next' : ''} onClick={() => updateAttributes({ part: d.name, lifts: JSON.stringify(setOut(d)) })}>
              {d.name}
              {!lifts.length && d === next && before.length > 0 && <small>Next</small>}
            </button>
          ))}
        </div>
      )}
      {!lifts.length && !plan && front && (
        <button type="button" className="bk-more" onClick={() => goToPage(front.id)}>
          Start from a ready-made program
        </button>
      )}
      {lifts.map((lift, i) => {
        const last = lastDone(before, lift.name, page?.id ?? '', day);
        const untouched = !lift.sets.some((s) => s.w || s.r);
        const count = isTimed(lift.goal) ? 'sec' : 'reps';
        const bare = lift.goal !== undefined && isBodyweight(lift.name) && !lift.sets.some((s) => s.w);
        return (
          <div key={`${i}${lift.name}`} className="bk-lift">
            <div className="bk-lift-top">
              <strong>{lift.name}</strong>
              <button type="button" aria-label={`Remove ${lift.name}`} onClick={() => save(lifts.filter((_, k) => k !== i))}>
                <Icon name="close" size={16} />
              </button>
            </div>
            {(last || lift.goal) && (
              <div className="bk-last">
                {lift.goal && `Aim for ${lift.goal}${count === 'sec' ? '' : ' reps'} a set. `}
                {last && `Last time: ${last.text}`}
              </div>
            )}
            {last && untouched && last.unit === unit && (
              <button type="button" className="bk-more" onClick={() => change(i, { ...lift, sets: [...last.sets, ...lift.sets.slice(last.sets.length)] })}>
                Same as last time
              </button>
            )}
            {lift.sets.map((s, n) => (
              <div key={n} className="bk-set">
                <span>Set {n + 1}</span>
                {!bare && (
                  <>
                    <Amount value={s.w} label={`${lift.name}, set ${n + 1}, weight in ${unit}`} onChange={(w) => change(i, { ...lift, sets: lift.sets.map((x, k) => (k === n ? { ...x, w } : x)) })} />
                    <span>{unit}</span>
                  </>
                )}
                <Amount value={s.r} whole placeholder={/^[\d–-]*/.exec(lift.goal ?? '')?.[0] || '0'} label={`${lift.name}, set ${n + 1}, ${count === 'sec' ? 'seconds' : 'reps'}`} onChange={(r) => change(i, { ...lift, sets: lift.sets.map((x, k) => (k === n ? { ...x, r } : x)) })} />
                <span>{count}</span>
                <button type="button" aria-label={`Remove set ${n + 1} of ${lift.name}`} onClick={() => change(i, { ...lift, sets: lift.sets.filter((_, k) => k !== n) })}>
                  <Icon name="minus" size={16} />
                </button>
              </div>
            ))}
            {/* The next set starts out like the one before it. */}
            {lift.sets.length < 40 && (
              <button type="button" className="bk-more" onClick={() => change(i, { ...lift, sets: [...lift.sets, lift.sets.at(-1) ?? { w: '', r: '' }] })}>
                Add set
              </button>
            )}
          </div>
        );
      })}
      {lifts.length < 60 && (
        <button type="button" className="bk-act" onClick={() => setPicking(true)}>
          <Icon name="plus" size={17} />
          Add exercise
        </button>
      )}
      {picking && (
        <Picker
          recent={recent}
          onClose={() => setPicking(false)}
          onPick={(name) => {
            setPicking(false);
            save([...lifts, { name, sets: [{ w: '', r: '' }] }]);
          }}
        />
      )}
    </>
  );
}

/* ---- Runs ---- */

function RunView(props: ReactNodeViewProps) {
  const { node, updateAttributes } = props;
  const { distance, seconds, effort } = node.attrs;
  const unit = node.attrs.unit as FarUnit;
  const day = useDay(node.attrs.day);
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const pace = paceOf(Number(distance), seconds);
  const setPart = (i: number) => (v: string) => updateAttributes({ day, seconds: parts.reduce((sum, p, k) => sum + (k === i ? Number(v) : p) * [3600, 60, 1][k], 0) });
  return (
    <>
      <LogTop day={day} what="run" onDay={(d) => updateAttributes({ day: d })} onRemove={() => remove(props)}>
        <Choice label="Distance in" options={['km', 'mi'] as const} value={unit} onChange={(u) => updateAttributes({ unit: u })} />
      </LogTop>
      <div className="bk-run">
        <div>
          <span>Distance</span>
          <span className="bk-run-far">
            <Amount value={distance} label={`Distance in ${unit}`} onChange={(v) => updateAttributes({ day, distance: v })} />
            {unit}
          </span>
        </div>
        <div>
          <span>Time</span>
          <span className="bk-run-time">
            {(['h', 'm', 's'] as const).map((u, i) => (
              <span key={u}>
                <Amount value={parts[i] ? String(parts[i]) : ''} whole most={i ? 59 : 99} label={['Hours', 'Minutes', 'Seconds'][i]} onChange={setPart(i)} />
                {u}
              </span>
            ))}
          </span>
        </div>
        <div className="bk-pace" aria-live="polite">
          <span>Pace</span>
          <strong>{pace || '0:00'}</strong> per {unit}
        </div>
      </div>
      <Choice label="Effort" options={EFFORTS} value={effort} onChange={(e) => updateAttributes({ effort: e === effort ? null : e })} />
    </>
  );
}

/* ---- The calendar at the front ---- */

function CalendarView({ node, updateAttributes }: ReactNodeViewProps) {
  const { pages, goToPage } = use(LogContext);
  const sport = node.attrs.sport as Sport;
  const logs = logsIn(pages, sport);
  const [today] = useState(() => new Date());
  const [back, setBack] = useState(0);
  const month = new Date(today.getFullYear(), today.getMonth() - back, 1);
  const on = new Map(logs.map((l) => [l.day, l.page]));
  const inMonth = logs.filter((l) => l.day.startsWith(dayOf(month).slice(0, 7))).length;
  const what = sport === 'gym' ? 'workout' : 'run';
  const [first, ...lines] = linesOf(logs, sport);
  const { unit, runs } = runsIn(sport === 'run' ? logs : []);
  const weeks = weeksOf(runs, today);
  const most = Math.max(...weeks.map((w) => w.distance));
  const blank = pages.at(-1);
  const plan = sport === 'gym' ? planOf(node.attrs.plan) : null;
  const [choosing, setChoosing] = useState<Place | null>(null);
  return (
    <>
      <div className="bk-cal-top">
        <button type="button" aria-label="Month before" onClick={() => setBack(back + 1)}>
          <Icon name="back" size={18} />
        </button>
        <strong aria-live="polite">{monthName(month)}</strong>
        <button type="button" aria-label="Month after" disabled={back === 0} onClick={() => setBack(back - 1)}>
          <Icon name="next" size={18} />
        </button>
      </div>
      <div className="bk-days is-names" aria-hidden="true">
        {[...'MTWTFSS'].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="bk-days">
        {monthDays(month.getFullYear(), month.getMonth()).map((d, i) => {
          if (!d) return <span key={i} />;
          const page = on.get(d);
          const number = Number(d.slice(8));
          const now = d === dayOf(today) ? 'is-today' : '';
          if (!page) return <span key={i} className={now}>{number}</span>;
          return (
            <button key={i} type="button" className={`is-logged ${now}`} aria-label={`Open the ${what} on ${number} ${monthName(month)}`} onClick={() => goToPage(page)}>
              {number}
            </button>
          );
        })}
      </div>
      <div className="bk-cal-sum">{logs.length === 0 ? `Each day you log a ${what} is marked here.` : `${inMonth} this month. ${first}.`}</div>
      {sport === 'gym' && !plan && (
        <div className="bk-where">
          <strong>Where will you train?</strong>
          <span>
            <button type="button" onClick={() => setChoosing('home')}>
              At home
            </button>
            <button type="button" onClick={() => setChoosing('gym')}>
              At the gym
            </button>
          </span>
        </div>
      )}
      {blank && (
        <button type="button" className="bk-act" onClick={() => goToPage(blank.id)}>
          <Icon name="plus" size={17} />
          Log a {what}
        </button>
      )}
      {plan && (
        <button type="button" className="bk-following" aria-label={`Your program, ${plan.name}. See or change it`} onClick={() => setChoosing('gym')}>
          <span>Your program</span>
          <strong>{plan.name}</strong>
          <Icon name="next" size={16} />
        </button>
      )}
      {choosing && (
        <ProgramDialog
          plan={plan}
          place={choosing}
          onClose={() => setChoosing(null)}
          onSave={(p) => updateAttributes({ plan: JSON.stringify(p) })}
          onStart={(p) => {
            updateAttributes({ plan: JSON.stringify(p) });
            setChoosing(null);
            if (blank) goToPage(blank.id);
          }}
        />
      )}
      {most > 0 && (
        <div className="bk-weeks" role="img" aria-label={`Distance in each of the last ${weeks.length} weeks: ${weeks.map((w) => `${Math.round(w.distance * 10) / 10} ${unit}`).join(', ')}`}>
          {weeks.map((w) => (
            <span key={w.from} style={{ '--far': w.distance / most } as CSSProperties}>
              {w.distance > 0 && <em>{Math.round(w.distance * 10) / 10}</em>}
              <i />
              {dateOf(w.from).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' })}
            </span>
          ))}
        </div>
      )}
      {lines.map((l) => (
        <div key={l} className="bk-line">
          {l}
        </div>
      ))}
    </>
  );
}

/* ---- Code ---- */

function CodeView(props: ReactNodeViewProps) {
  const { node, updateAttributes } = props;
  const { language } = node.attrs;
  const [wrap, setWrap] = useState(true);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const [code, type] = useTyped(node.attrs.code, (text) => {
    // Pasted into an empty card, code says for itself what it's written in.
    const guess = node.attrs.code ? undefined : guessLanguage(text);
    updateAttributes({ code: text, ...(guess && { language: guess }) });
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Older web views only copy what's selected.
      area.current?.select();
      document.execCommand('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <>
      <div className="bk-code-top">
        <span className="bk-code-mark" aria-hidden="true">
          <Icon name="code" size={17} />
        </span>
        <select value={language} aria-label="Language" onChange={(e) => updateAttributes({ language: e.target.value })}>
          {LANGUAGES.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button type="button" aria-label="Wrap long lines" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
          <Icon name="wrap" size={17} />
        </button>
        <button type="button" aria-label={copied ? 'Copied' : 'Copy the code'} disabled={!code} onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} size={17} />
        </button>
        <button type="button" aria-label="Remove this code" onClick={() => remove(props)}>
          <Icon name="trash" size={17} />
        </button>
      </div>
      <div className={`bk-code-body ${wrap ? '' : 'is-long'}`}>
        {/* What's typed is clear, and lies exactly over the same words in colour. */}
        <pre aria-hidden="true">
          {pieces(code, language).map(([kind, text], i) => (
            <span key={i} className={kind && `t-${kind}`}>
              {text}
            </span>
          ))}
          {'\n'}
        </pre>
        <textarea
          ref={area}
          value={code}
          placeholder="Paste your code here"
          aria-label="Code"
          maxLength={LONGEST_CODE}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap={wrap ? 'soft' : 'off'}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            // Tab indents, unless there's nothing here yet to indent. Escape gives Tab back.
            if (e.key === 'Escape') e.currentTarget.blur();
            if (e.key !== 'Tab' || e.shiftKey || !code) return;
            e.preventDefault();
            document.execCommand('insertText', false, '    ');
          }}
        />
      </div>
    </>
  );
}

/* ---- Somewhere for a picture ---- */

function SlotView({ node, editor, getPos }: ReactNodeViewProps) {
  const { page, pickMedia } = use(LogContext);
  const add = async () => {
    if (!page) return;
    const items = await pickMedia(page.id, 'photo');
    const pos = getPos();
    // The pictures take its place.
    if (items.length && pos !== undefined && !editor.isDestroyed) insertPicturesAt(editor, items, { from: pos, to: pos + node.nodeSize });
  };
  return (
    <button type="button" className="bk-slot" onClick={add}>
      <Icon name="image" size={19} />
      {node.attrs.text}
    </button>
  );
}

const VIEWS: Record<Tracker, ComponentType<ReactNodeViewProps>> = { workout: WorkoutView, run: RunView, calendar: CalendarView, codeCard: CodeView, slot: SlotView };
const plain = (node: ProseNode): DocNode => ({ type: node.type.name, attrs: node.attrs });

function make(type: Tracker) {
  const View = VIEWS[type];
  function Tracked(props: ReactNodeViewProps) {
    const { rule } = use(PictureContext);
    // The ruled lines begin again beneath it, wherever that now is.
    useLayoutEffect(rule);
    return (
      <NodeViewWrapper className={`${classOf(type)} is-live`} data-picture="block" data-no-turn={type === 'calendar' || type === 'slot' ? undefined : true} contentEditable={false}>
        <View {...props} />
      </NodeViewWrapper>
    );
  }
  return Node.create({
    name: type,
    group: 'block',
    atom: true,
    selectable: false,
    draggable: false,
    addAttributes: () => Object.fromEntries(Object.entries(BLANK[type]).map(([name, otherwise]) => [name, { default: otherwise, rendered: false, parseHTML: (el: HTMLElement) => attributeOf(el, name) ?? otherwise }])),
    parseHTML: () => [{ tag: `div[data-tracker="${type}"]` }],
    renderHTML: ({ node }) => ['div', { class: classOf(type), 'data-picture': 'block', 'data-tracker': type, 'data-kept': JSON.stringify(node.attrs) }, ...draw(plain(node), paint)],
    renderText: ({ node }) => trackerText(plain(node)),
    addNodeView: () => ReactNodeViewRenderer(Tracked, { stopEvent: ({ event }) => !event.type.startsWith('drag') }),
  });
}
/** Carried along when a tracker is copied from one page to another. */
function attributeOf(el: HTMLElement, name: string): unknown {
  try {
    return JSON.parse(el.dataset.kept ?? '{}')[name];
  } catch {
    return undefined;
  }
}
export const Trackers = (Object.keys(BLANK) as Tracker[]).map(make);

/** Adds an empty tracker before the paragraph with the caret in it. */
export function addTracker(editor: Editor, type: Tracker) {
  const { $from } = editor.state.selection;
  const at = $from.depth > 0 ? $from.before(1) : $from.pos;
  editor.commands.insertContentAt(at, { type, attrs: { ...BLANK[type] } }, { updateSelection: false });
}
