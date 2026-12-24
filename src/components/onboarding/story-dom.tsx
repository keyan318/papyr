'use dom';

import './story.css';

import { Asset } from 'expo-asset';
import type { DOMProps } from 'expo/dom';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type PointerEvent } from 'react';

import { registerFonts } from '@/components/book/fonts';
import { useSteadyViewport } from '@/components/book/hooks';
import { Air, burst, Face, fly, HoldPage, HoldRow, Seal, Stem, type Feel, type Point } from '@/components/onboarding/hold';
import { MARCUS } from '@/components/onboarding/marcus';
import { SCENES } from '@/components/onboarding/scenes';
import { sound } from '@/components/onboarding/sound';
import { PAINTINGS } from '@/lib/covers';
import { promise, QUESTIONS, type Answers } from '@/lib/onboarding';

/** `tone` is the scene's own ground, darkened, so the drawing runs on into the words. */
type Scene = { when: string; title: string; text: string; alt: string; tone: string };

const STORY: Scene[] = [
  { when: 'A true story', title: 'The emperor who wrote to himself', text: 'Nearly two thousand years ago, the most powerful man in Rome kept a private notebook. This is one day in his life.', alt: 'Marcus Aurelius writes at his desk by moonlight', tone: '#101a38' },
  { when: 'Rome, around AD 133', title: 'A serious boy', text: 'At about twelve, Marcus put on a philosopher’s rough cloak, slept on the floor, and began to question how he should live.', alt: 'A small boy in a rough cloak stands beside tall Roman columns', tone: '#40241d' },
  { when: 'His teacher', title: 'He didn’t work it out alone', text: 'Junius Rusticus told him plainly when his character needed work, and lent him a book that shaped the rest of his life.', alt: 'An older man hands a scroll to young Marcus', tone: '#3b2723' },
  { when: 'Dawn, years later', title: 'He ruled Rome. Mornings were still hard.', text: 'At thirty-nine he became emperor. He still had to talk himself out of bed, and he wrote that down too.', alt: 'Marcus walks along a palace terrace at sunrise', tone: '#33213c' },
  { when: 'Early morning', title: 'First, he prepared his mind', text: 'Today I will meet people who are meddling, ungrateful and arrogant, he reminded himself. None of them can truly harm me.', alt: 'Marcus writes at his desk in morning light', tone: '#3a2923' },
  { when: 'Midday', title: 'Then everyone wanted something', text: 'Petitions. Trials. Letters. Senators. Decision after decision ended at his door.', alt: 'Marcus walks through the forum as letters fly at him', tone: '#40302a' },
  { when: 'The Danube frontier', title: 'Some years, the day was a war', text: 'He spent much of his reign in army camps while plague crossed the empire. He outlived most of his children.', alt: 'Marcus walks through a snowy army camp by the Danube', tone: '#22304a' },
  { when: 'Nightfall', title: 'It all came back at night', text: 'Worry, grief, anger, duty. Kept inside, the same thoughts circle and never land.', alt: 'Marcus with a tangled gold thread above his head', tone: '#0e1836' },
  { when: 'By lamplight', title: 'So he picked up his pen', text: 'Every worry became a word, and every word had a place.', alt: 'Marcus writes beside a sheet of papyrus holding a tangled thread', tone: '#101a38' },
  { when: 'On the page', title: 'Now he could answer his thoughts', text: 'In his head, a worry was just a feeling. Written down, it was a sentence he could question.', alt: 'A papyrus sheet with a worry, crossed out, and its answer', tone: '#101a38' },
  { when: 'After Marcus', title: 'He never wrote it for us', text: 'The notes were his own, a place to think. We call them the Meditations, and people still read them today.', alt: 'The empty desk with a lamp and scrolls', tone: '#101a38' },
  { when: 'Tonight', title: 'Now it’s your turn', text: 'Book One of the Meditations thanks his teachers by name. Here you can write alone, or with teachers of your own.', alt: 'Marcus smiles behind a row of journals', tone: '#101f3b' },
];
/** What Papyr is for. */
const VALUE: Scene[] = [
  { when: 'Your memories', title: 'Keep the whole day, not just the photo', text: 'Set photos and videos beside the words that explain them, on pages you turn like a real book.', alt: 'An open journal with a photo of the sea, a birthday video and handwriting', tone: '#291d38' },
  { when: 'The people you love', title: 'Say thank you while you can', text: 'Fill a journal with what you’re grateful to them for, then send a link. It opens like a real book, with pages to turn.', alt: 'A journal called Gratitude Journal, with white roses by Van Gogh on its cover', tone: '#381a28' },
  { when: 'Your lessons', title: 'Learn it once. Keep it for good.', text: 'Write down what went wrong, what worked and what you’d do differently, so it’s there when you need it again.', alt: 'A journal page listing three lessons from the year', tone: '#0c2931' },
  { when: 'Your teachers', title: 'Never face a blank page alone', text: 'Guided journals ask you good questions, inspired by modern teachers like Robert Greene, Naval Ravikant and Ali Abdaal.', alt: 'A guided journal with printed questions and handwritten answers', tone: '#141f45' },
  { when: 'All in one place', title: 'A journal you’ll want to come back to', text: 'Your memories, thanks and lessons in books you design yourself. No feed and no likes. You choose what to share.', alt: 'A shelf of finished journals above a journal by candlelight', tone: '#101a38' },
];
const SHOWN = [...STORY, ...VALUE];
const MIND = 7;
const KNOT = 8;
const WHY = STORY.length;
const THANKS = WHY + 1;
const HELLO = SHOWN.length;
const ASK = HELLO + 1;
/** Where the reader's promise is sealed, after the questions. */
const SEAL = ASK + QUESTIONS.length;
const LAST = SEAL;
/** How long to admire the seal before moving on. */
const ADMIRE = 1700;
/** The page takes on the light of the hour they chose. */
const HOURS: Record<string, string> = { morning: '#5a3148', midday: '#1d4a72', night: '#0e1736', loud: '#3a2558' };

/** The thread of his thoughts: a tangle at 0, lines of writing at 1. */
function thread(scene: number, t: number) {
  const e = t * t * (3 - 2 * t);
  const [cx, cy, size] = scene === KNOT ? [299, 196, 58] : [232, 158, 74];
  let d = '';
  for (let row = 0; row < 6; row++) {
    for (let k = 0; k <= 44; k++) {
      const u = k / 44;
      const a = (row + u) * 5.1;
      const kx = cx + size * Math.sin(a * 1.7 + 0.6) * (0.72 + 0.28 * Math.cos(a * 0.63));
      const ky = cy + size * 0.82 * Math.cos(a * 2.3) * (0.7 + 0.3 * Math.sin(a * 0.9));
      const lx = 246 + u * (row === 5 ? 62 : 110);
      const ly = 118 + row * 34 + 5 * Math.sin(u * 46 + row) * (0.6 + 0.4 * Math.sin(u * 17 + row * 2));
      d += `${k || (row && e === 0) ? 'L' : 'M'}${(kx + (lx - kx) * e).toFixed(1)} ${(ky + (ly - ky) * e).toFixed(1)}`;
    }
  }
  return d;
}

const Drawing = ({ svg, className }: { svg: string; className: string }) => <div aria-hidden className={className} dangerouslySetInnerHTML={{ __html: svg }} />;

/** The front of a gratitude journal, bound the way the app binds one with this painting. */
function GratitudeJournal() {
  const roses = PAINTINGS.find((p) => p.id === 'roses')!;
  return (
    <g className="rise d1">
      <rect x="85" y="124" width="232" height="328" rx="6" fill="#1B3F2F" />
      <rect x="88" y="128" width="225" height="320" rx="3" fill="#E9EDF2" />
      <rect x="83" y="120" width="226" height="328" rx="5" fill={roses.cloth} />
      <image href={Asset.fromModule(roses.image).uri} x="83" y="120" width="226" height="213" preserveAspectRatio="xMidYMid slice" />
      <text x="111" y="372" fontSize="27">
        Gratitude
      </text>
      <text x="111" y="405" fontSize="27">
        Journal
      </text>
      <rect x="83" y="120" width="13" height="328" fill="#000" opacity=".16" />
      <rect x="96" y="120" width="3" height="328" fill="#000" opacity=".26" />
      <rect x="99" y="120" width="2" height="328" fill="#fff" opacity=".2" />
    </g>
  );
}

type Props = {
  /** Room to leave for the clock and the home bar. */
  top: number;
  bottom: number;
  done: (answers: Answers) => Promise<void>;
  /** Whether they came to watch it again and can close it. */
  again: boolean;
  close: () => Promise<void>;
  /** Held still until the opening animation clears. */
  ready: boolean;
  music: boolean;
  setMusic: (on: boolean) => Promise<void>;
  /** Whether a screen reader is on. It can't hold a finger down, so its taps answer. */
  reader: boolean;
  feel: (kind: Feel) => Promise<void>;
  dom?: DOMProps;
};

/** Words arrive one behind the other. */
const Title = ({ children }: { children: string }) => (
  <h1>
    {children.split(' ').map((word, i) => (
      <span key={i} style={{ animationDelay: `${0.18 + i * 0.045}s` }}>
        {word}{' '}
      </span>
    ))}
  </h1>
);

const RING = 2 * Math.PI * 27;

/** A day in the life of Marcus Aurelius, what Papyr is for, and then his questions for the reader. Skipping the story still shows what Papyr is for. */
export default function StoryDom({ top, bottom, done, again, close, ready, music, setMusic, reader, feel }: Props) {
  const [at, setAt] = useState(0);
  /** The scene being left, kept underneath while the next one fades in over it. */
  const [under, setUnder] = useState<number>();
  const [slid, setSlid] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const touch = useRef<number>(undefined);
  /** Where a pull on the thread began: the finger, the thread, and how far a full pull is. */
  const pull = useRef<{ x: number; from: number; span: number }>(undefined);
  /** Set when someone let go too soon, to say how it works. */
  const [short, setShort] = useState(0);
  const [sealed, setSealed] = useState(false);
  const air = useRef<HTMLDivElement>(null);
  const stem = useRef<HTMLDivElement>(null);
  useSteadyViewport();
  useEffect(registerFonts, []);
  useEffect(() => sound.mute(!music), [music]);
  useEffect(() => sound.prepare(), []);
  /** The last string the thread was drawn over. */
  const strung = useRef(0);

  const scene = SHOWN[at];
  const question = QUESTIONS[at - ASK];
  const chosen = (question && answers[question.id]) ?? [];
  const written = slid >= 95;
  const writing = at === KNOT && !written;
  const blocked = writing || (question !== undefined && chosen.length === 0);

  const grown = QUESTIONS.filter((q) => answers[q.id]?.length).length + (sealed ? 1 : 0);
  const hour = at >= ASK ? HOURS[answers.when?.[0] ?? ''] : undefined;

  const show = (to: number) => {
    sound.turn(to > at);
    const asked = QUESTIONS[to - ASK];
    if (asked && asked.id !== 'much') sound.deal(asked.options.length);
    setShort(0);
    setUnder(at < HELLO ? at : undefined);
    setAt(to);
  };
  const next = () => {
    if (blocked) return;
    // Nobody who says they won't write is asked to promise it.
    if (question?.id === 'sure' && chosen[0] === 'no') void done(answers);
    else show(at + 1);
  };
  const back = () => at > 0 && show(at - 1);
  /** Where the stem stands, for the sounds that end there. */
  const stemAt = () => {
    const box = stem.current?.getBoundingClientRect();
    return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : sound.middle();
  };
  const choose = (id: string, from: Point) => {
    if (!question || chosen.includes(id)) return;
    setAnswers({ ...answers, [question.id]: question.many ? [...chosen, id] : [id] });
    setShort(0);
    void feel('land');
    // The next leaf's note, or the last one's again when this question already has its leaf.
    sound.land(from, stemAt(), chosen.length ? grown - 1 : grown);
    burst(air.current, from, 12);
    fly(air.current, from, stem.current);
  };
  const takeBack = (id: string, from: Point) => {
    if (!question) return;
    sound.takeBack(from);
    setAnswers({ ...answers, [question.id]: chosen.filter((x) => x !== id) });
  };
  const seal = (from: Point) => {
    if (sealed) return;
    setSealed(true);
    void feel('seal');
    sound.seal(from, stemAt());
    burst(air.current, from, 30);
    fly(air.current, from, stem.current);
  };
  const finish = useEffectEvent(() => void done(answers));
  useEffect(() => {
    if (!sealed) return;
    const t = setTimeout(finish, ADMIRE);
    return () => clearTimeout(t);
  }, [sealed]);
  /** Pulls the thread to an amount, plucking a string for every stretch of it that comes straight. */
  const draw = (to: number, from: Point) => {
    const string = Math.floor(to / 14);
    if (to >= 95 && strung.current < 99) {
      strung.current = 99;
      void feel('land');
      sound.bloom();
    } else if (strung.current < 99 && string !== strung.current) {
      strung.current = string;
      sound.step(string, from);
    }
    setSlid(to);
  };
  /** While he writes, a drag anywhere on the drawing or the slider pulls the thread, so it never has to start at the edge of the phone. */
  const grab = (e: PointerEvent<HTMLElement>) => {
    if (!e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pull.current = { x: e.clientX, from: slid, span: Math.min(e.currentTarget.clientWidth - 60, e.currentTarget.matches('.onb-arts') ? 200 : 280) };
  };
  const drag = (e: PointerEvent<HTMLElement>) => {
    // The drawing leans after the finger, less the further it goes.
    if (touch.current !== undefined) {
      const far = e.clientX - touch.current;
      e.currentTarget.style.setProperty('--lean', `${(7 * far) / (Math.abs(far) + 60)}px`);
    }
    if (!pull.current || !e.isPrimary) return;
    const { x, from, span } = pull.current;
    draw(Math.max(0, Math.min(100, from + ((e.clientX - x) / span) * 100)), { x: e.clientX, y: e.clientY });
  };
  const release = () => {
    if (pull.current && slid >= 75) draw(100, sound.middle());
    pull.current = undefined;
  };
  /** The drawing can be swiped like a page. */
  const lift = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.removeProperty('--lean');
    if (pull.current) return release();
    if (touch.current === undefined) return;
    const moved = e.clientX - touch.current;
    touch.current = undefined;
    if (moved < -48) next();
    if (moved > 48) back();
  };

  const label = { 0: 'Begin', [HELLO - 1]: 'Meet Marcus', [HELLO]: 'Ask me' }[at];
  const layers = [under, at].filter((i, n, all): i is number => i !== undefined && i < HELLO && all.indexOf(i) === n);

  return (
    <div className={`onb${ready ? '' : ' held'}`} style={{ '--top': `${top}px`, '--bottom': `${bottom}px`, '--tone': scene?.tone ?? hour ?? '#1b2a5e' } as CSSProperties}>
      <div
        className="onb-stage"
        onClickCapture={(e) => {
          // The things you hold have sounds of their own.
          const button = (e.target as Element).closest('button');
          if (!button || button.disabled || button.matches('.onb-hold, .onb-paper, .onb-wax')) return;
          const { left, top, width, height } = button.getBoundingClientRect();
          sound.tap({ x: left + width / 2, y: top + height / 2 });
        }}>
        {scene && (
          <div
            className={`onb-arts${writing ? ' pulling' : ''}`}
            onPointerDown={(e) => {
              if (writing) grab(e);
              else touch.current = e.clientX;
            }}
            onPointerMove={drag}
            onPointerUp={lift}
            onPointerCancel={(e) => {
              e.currentTarget.style.removeProperty('--lean');
              touch.current = undefined;
              release();
            }}>
            {layers.map((i) => (
              <div
                key={i}
                role="img"
                aria-hidden={i !== at}
                aria-label={SHOWN[i].alt}
                style={{ '--tone': SHOWN[i].tone } as CSSProperties}
                className={`onb-art${i === KNOT && written ? ' written' : ''}`}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget && i === at) setUnder(undefined);
                }}>
                <svg viewBox="0 0 390 560" preserveAspectRatio="xMidYMax slice">
                  <g dangerouslySetInnerHTML={{ __html: SCENES[i] }} />
                  {i === THANKS && <GratitudeJournal />}
                  {i === MIND && <path d={thread(i, 0)} className="draw" pathLength={100} fill="none" stroke="#EDB63C" strokeWidth="2.6" strokeLinecap="round" />}
                  {i === KNOT && <path d={thread(i, slid / 100)} fill="none" stroke={slid > 60 ? '#2B2235' : slid > 30 ? '#8A5A1E' : '#C9871F'} strokeWidth="2.6" strokeLinecap="round" />}
                </svg>
              </div>
            ))}
          </div>
        )}

        {scene && (
          <section className="onb-words" key={at}>
            <p className="onb-when">{scene.when}</p>
            <Title>{scene.title}</Title>
            <p className="onb-text" aria-live="polite">
              {at === KNOT && written ? 'One thought at a time, the knot became lines. Nothing outside had changed. His mind had room again.' : scene.text}
            </p>
          </section>
        )}

        {at === HELLO && (
          <section className="onb-page onb-hello">
            <Drawing svg={MARCUS.glad} className="onb-big breath" />
            <Title>I’m Marcus. I’ll keep you company here.</Title>
            <p className="onb-text">First, a few honest questions. There are no right answers, only true ones.</p>
          </section>
        )}

        {question && (
          <section className="onb-page onb-ask" key={at}>
            <div className="onb-says">
              <Face look={chosen.length ? 'glad' : question.id === 'mind' || question.id === 'much' ? 'think' : 'calm'} heard={chosen.join()} />
              <p key={chosen.length ? 'after' : 'before'} aria-live="polite">
                {chosen.length ? question.after : question.before}
              </p>
            </div>
            <Title>{question.ask}</Title>
            <p className={`onb-hint${short ? ' short' : ''}`} key={short} aria-live="polite">
              {question.id === 'much'
                ? 'Hold the page. Let go when it’s honest.'
                : short
                  ? 'Keep your finger there until it fills'
                  : question.many
                    ? 'Press and hold all that fit. Tap to take one back.'
                    : 'Press and hold your answer'}
            </p>
            {question.id === 'much' ? (
              <HoldPage
                labels={question.options.map((o) => o.label)}
                chosen={question.options.findIndex((o) => o.id === chosen[0])}
                onChoose={(i, from) => choose(question.options[i].id, from)}
                feel={feel}
              />
            ) : (
              <div className="onb-options">
                {question.options.map((o, i) => (
                  <HoldRow
                    key={o.id}
                    label={o.label}
                    chosen={chosen.includes(o.id)}
                    many={!!question.many}
                    turn={i}
                    reader={reader}
                    onChoose={(from) => choose(o.id, from)}
                    onRemove={(from) => takeBack(o.id, from)}
                    onShort={() => setShort(short + 1)}
                    feel={feel}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {at === SEAL && (
          <section className="onb-page onb-ask" key={at}>
            <div className="onb-says">
              <Face look={sealed ? 'glad' : 'calm'} heard={sealed ? 'sealed' : ''} />
              <p key={sealed ? 'after' : 'before'} aria-live="polite">
                {sealed ? 'Good. I’ll see you there.' : 'We closed our letters with a ring pressed in wax. Your thumb will do.'}
              </p>
            </div>
            <Title>Make it a promise to yourself</Title>
            <p className={`onb-hint${short ? ' short' : ''}`} key={short} aria-live="polite">
              {sealed ? 'Sealed' : short ? 'Keep pressing until the wax sets' : 'Press and hold the wax to seal it'}
            </p>
            <Seal promise={promise(answers)} sealed={sealed} reader={reader} onSeal={seal} onShort={() => setShort(short + 1)} feel={feel} />
          </section>
        )}

        <div className="onb-top">
          {again ? (
            <button type="button" onClick={() => void close()}>
              Close
            </button>
          ) : (
            <span />
          )}
          {scene && at > 0 && (
            <button type="button" onClick={() => show(at < WHY ? WHY : HELLO)}>
              Skip
            </button>
          )}
          <button type="button" className="onb-sound" aria-pressed={music} aria-label="Music and sounds" onClick={() => {
              // Straight away, without waiting to hear back from the app.
              sound.mute(music);
              if (!music) sound.bloom(0.16);
              void setMusic(!music);
            }}>
            <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8v4h3l4 3.500v-11L6 8z" fill="currentColor" />
              <path d={music ? 'M13 7.200a4 4 0 0 1 0 5.600M15.300 5a7 7 0 0 1 0 10' : 'M13.500 8l4 4M17.500 8l-4 4'} />
            </svg>
          </button>
        </div>

        {/* The slider has the whole row to itself, so a missed drag can't land on Back. */}
        <div className="onb-foot" key={writing ? 'slide' : 'steps'}>
          {writing && (
            <div className="onb-slide" style={{ '--at': slid / 100 } as CSSProperties} onPointerDown={grab} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}>
              <span aria-hidden>Slide to help him write</span>
              <i aria-hidden>
                <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 11H18M12.500 5.500L18 11L12.500 16.500" />
                </svg>
              </i>
              <input type="range" aria-label="Slide to help him write" min={0} max={100} step={5} value={Math.round(slid)} onChange={(e) => draw(Number(e.target.value), sound.middle())} />
            </div>
          )}
          {at > 0 && !writing && !sealed && (
            <button type="button" className="onb-back" aria-label="Back" onClick={back}>
              <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 4L6 10L12 16" />
              </svg>
            </button>
          )}
          {at >= ASK && <Stem open={grown} ref={stem} />}
          {at === SEAL && !sealed && (
            <button type="button" className="onb-later" onClick={() => void done(answers)}>
              Not now
            </button>
          )}
          <button type="button" className={`onb-go${question ? ' waits' : ''}`} hidden={writing || at === SEAL} disabled={blocked} aria-label={label ?? 'Continue'} onClick={next}>
            {label && <span key={label}>{label}</span>}
            <svg aria-hidden width="60" height="60" viewBox="0 0 60 60" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="30" cy="30" r="27" stroke="currentColor" strokeOpacity=".22" strokeWidth="2" />
              <circle className="onb-ring" cx="30" cy="30" r="27" stroke="#EDB63C" strokeWidth="2" strokeDasharray={RING} strokeDashoffset={RING * (1 - at / LAST)} transform="rotate(-90 30 30)" />
              <circle cx="30" cy="30" r="21.500" fill="#EDB63C" />
              <circle key={`ripple${at}`} className="onb-ripple" cx="30" cy="30" r="21.500" stroke="#EDB63C" strokeWidth="2" />
              <path key={at} className="onb-arrow" d="M23 30H37M31.500 24L37.500 30L31.500 36" stroke="#1a1a33" strokeWidth="2.200" />
            </svg>
          </button>
        </div>
      </div>
      <Air ref={air} />
    </div>
  );
}
