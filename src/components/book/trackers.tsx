import { Node, type Editor } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { createContext, use, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { Icon } from '@/components/book/icons';
import { insertPicturesAt, PictureContext } from '@/components/book/picture';
import EXERCISES from '@/lib/exercises.json';
import type { DocNode, Media, Page, Placed } from '@/lib/model';
import { guessLanguage, paint, pieces } from '@/lib/paint-code';
import { BLANK, classOf, dateOf, dayOf, draw, EFFORTS, isDay, LANGUAGES, lastTime, liftsOf, linesOf, logsIn, LONGEST_CODE, monthDays, monthName, paceOf, runsIn, trackerText, typedAmount, weeksOf, type FarUnit, type Lift, type Sport, type Tracker, type WeightUnit } from '@/lib/trackers';

type LogTools = {
  /** The page this is on, and every page of the journal, for what depends on the others. */
  page: Page | null;
  pages: Page[];
  pickMedia: (pageId: string, kind: Media['kind']) => Promise<Placed[]>;
  goToPage: (pageId: string) => void;
};
export const LogContext = createContext<LogTools>({ page: null, pages: [], pickMedia: async () => [], goToPage: () => {} });

/**
 * A field that keeps what's being typed to itself. What's on the page comes back a moment after each key, which would send the
 * caret to the end; so it's only taken from there when something else has changed it, such as Undo.
 */
function useTyped(value: string, save: (text: string) => void) {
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

function Amount({ value, label, onChange, whole, most = 9999, placeholder = '0' }: { value: string; label: string; onChange: (v: string) => void; whole?: boolean; most?: number; placeholder?: string }) {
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

type Exercise = [name: string, group: string, gear: string];
const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Stretching'];

/** Every exercise there is, over the whole desk. The list comes from Free Exercise DB, which is in the public domain. */
function Picker({ recent, onPick, onClose }: { recent: string[]; onPick: (name: string) => void; onClose: () => void }) {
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

function WorkoutView(props: ReactNodeViewProps) {
  const { node, updateAttributes } = props;
  const { page, pages } = use(LogContext);
  const [picking, setPicking] = useState(false);
  const unit = node.attrs.unit as WeightUnit;
  const lifts = liftsOf(node.attrs.lifts);
  const day = useDay(node.attrs.day);
  const before = logsIn(pages, 'gym');
  const recent = [...new Set(before.toReversed().flatMap((l) => liftsOf(l.node.attrs?.lifts).map((x) => x.name)))].slice(0, 8);

  const save = (next: Lift[]) => updateAttributes({ lifts: JSON.stringify(next), day });
  const change = (i: number, lift: Lift) => save(lifts.map((l, k) => (k === i ? lift : l)));
  return (
    <>
      <LogTop day={day} what="workout" onDay={(d) => updateAttributes({ day: d })} onRemove={() => remove(props)}>
        <Choice label="Weights in" options={['kg', 'lb'] as const} value={unit} onChange={(u) => updateAttributes({ unit: u })} />
      </LogTop>
      {lifts.map((lift, i) => {
        const last = lastTime(before, lift.name, page?.id ?? '', day);
        return (
          <div key={`${i}${lift.name}`} className="bk-lift">
            <div className="bk-lift-top">
              <strong>{lift.name}</strong>
              <button type="button" aria-label={`Remove ${lift.name}`} onClick={() => save(lifts.filter((_, k) => k !== i))}>
                <Icon name="close" size={16} />
              </button>
            </div>
            {last && <div className="bk-last">Last time: {last}</div>}
            {lift.sets.map((s, n) => (
              <div key={n} className="bk-set">
                <span>Set {n + 1}</span>
                <Amount value={s.w} label={`${lift.name}, set ${n + 1}, weight in ${unit}`} onChange={(w) => change(i, { ...lift, sets: lift.sets.map((x, k) => (k === n ? { ...x, w } : x)) })} />
                <span>{unit}</span>
                <Amount value={s.r} whole label={`${lift.name}, set ${n + 1}, reps`} onChange={(r) => change(i, { ...lift, sets: lift.sets.map((x, k) => (k === n ? { ...x, r } : x)) })} />
                <span>reps</span>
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

function CalendarView({ node }: ReactNodeViewProps) {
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
      {blank && (
        <button type="button" className="bk-act" onClick={() => goToPage(blank.id)}>
          <Icon name="plus" size={17} />
          Log a {what}
        </button>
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
