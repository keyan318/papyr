'use dom';

import './questions.css';

import type { DOMProps } from 'expo/dom';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';

import { registerFonts } from '@/components/book/fonts';
import { useSteadyViewport } from '@/components/book/hooks';
import { Air, burst, Face, fly, HoldPage, HoldRow, Seal, Stem, type Feel, type Point } from '@/components/onboarding/hold';
import { MARCUS } from '@/components/onboarding/marcus';
import { sound } from '@/components/onboarding/sound';
import { Tour } from '@/components/onboarding/tour';
import { promise, QUESTIONS, type Answers } from '@/lib/onboarding';

/** The website's scenes, showing what Papyr does. */
const TOUR = -1;
/** Marcus says who's asking. */
const HELLO = 0;
const ASK = HELLO + 1;
/** Where the reader's promise is sealed, after the questions. */
const SEAL = ASK + QUESTIONS.length;
const LAST = SEAL;
/** How long to admire the seal before moving on. */
const ADMIRE = 1700;
/** After an answer, time to read what Marcus says back before the next question comes by itself. */
const HEARD = 1400;
/** Longer where more than one answer fits, so there's time to reach for another. */
const ANOTHER = 2400;
/** The page takes on the light of the hour they chose. */
const HOURS: Record<string, string> = { morning: '#5a3148', midday: '#1d4a72', night: '#0e1736', loud: '#3a2558' };

const Drawing = ({ svg, className }: { svg: string; className: string }) => <div aria-hidden className={className} dangerouslySetInnerHTML={{ __html: svg }} />;

type Props = {
  /** Room to leave for the clock and the home bar. */
  top: number;
  bottom: number;
  done: (answers: Answers) => Promise<void>;
  /** Told when the questions begin. */
  asking: (on: boolean) => Promise<void>;
  /** Told whether what's behind the phone's clock is dark. */
  dark: (on: boolean) => Promise<void>;
  /** Whether they came to see it again and can close it. */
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

/** What Papyr does, and then Marcus's questions for the reader. */
export default function WelcomeDom({ top, bottom, done, asking, dark, again, close, ready, music, setMusic, reader, feel }: Props) {
  const [at, setAt] = useState(TOUR);
  const [answers, setAnswers] = useState<Answers>({});
  /** Set when someone let go too soon, to say how it works. */
  const [short, setShort] = useState(0);
  const [sealed, setSealed] = useState(false);
  /** They've just answered, so the next question is on its way. */
  const [moving, setMoving] = useState(false);
  /** Nothing moves on while a finger is on the answers. */
  const [touching, setTouching] = useState(false);
  const air = useRef<HTMLDivElement>(null);
  const stem = useRef<HTMLDivElement>(null);
  useSteadyViewport();
  useEffect(registerFonts, []);
  useEffect(() => sound.mute(!music), [music]);
  useEffect(() => sound.prepare(), []);

  const question = QUESTIONS[at - ASK];
  const chosen = (question && answers[question.id]) ?? [];
  const blocked = question !== undefined && chosen.length === 0;

  const grown = QUESTIONS.filter((q) => answers[q.id]?.length).length + (sealed ? 1 : 0);
  const hour = at >= ASK ? HOURS[answers.when?.[0] ?? ''] : undefined;

  const show = (to: number) => {
    sound.turn(to > at);
    const asked = QUESTIONS[to - ASK];
    if (asked && asked.id !== 'much') sound.deal(asked.options.length);
    setShort(0);
    setMoving(false);
    setTouching(false);
    if (to === TOUR || at === TOUR) void asking(to !== TOUR);
    if (to !== TOUR) void dark(true);
    setAt(to);
  };
  const next = () => {
    if (blocked) return;
    setMoving(false);
    // Nobody who says they won't write is asked to promise it.
    if (question?.id === 'sure' && chosen[0] === 'no') void done(answers);
    else show(at + 1);
  };
  const back = () => show(at - 1);
  const goOn = useEffectEvent(next);
  const pause = question?.many ? ANOTHER : HEARD;
  useEffect(() => {
    if (!moving || touching) return;
    const t = setTimeout(goOn, pause);
    return () => clearTimeout(t);
  }, [moving, touching, answers, pause]);
  /** Where the stem stands, for the sounds that end there. */
  const stemAt = () => {
    const box = stem.current?.getBoundingClientRect();
    return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : sound.middle();
  };
  const choose = (id: string, from: Point) => {
    if (!question) return;
    // A screen reader takes its time over several answers, and has the button instead.
    setMoving(!(reader && question.many));
    if (chosen.includes(id)) return;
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
  const label = at === HELLO ? 'Ask me' : undefined;

  if (at === TOUR) return <Tour top={top} bottom={bottom} dark={(on) => void dark(on)} start={() => show(HELLO)} close={again ? () => void close() : undefined} />;

  return (
    <div className={`onb${ready ? '' : ' held'}`} style={{ '--top': `${top}px`, '--bottom': `${bottom}px`, '--tone': hour ?? '#1b2a5e' } as CSSProperties}>
      <div
        className="onb-stage"
        onClickCapture={(e) => {
          // The things you hold have sounds of their own.
          const button = (e.target as Element).closest('button');
          if (!button || button.disabled || button.matches('.onb-hold, .onb-paper, .onb-wax')) return;
          const { left, top, width, height } = button.getBoundingClientRect();
          sound.tap({ x: left + width / 2, y: top + height / 2 });
        }}>
        {at === HELLO && (
          <section className="onb-page onb-hello">
            <Drawing svg={MARCUS.glad} className="onb-big breath" />
            <Title>I’m Marcus. I’ll keep you company here.</Title>
            <p className="onb-text">First, a few honest questions. There are no right answers, only true ones.</p>
          </section>
        )}

        {question && (
          <section
            className="onb-page onb-ask"
            key={at}
            onPointerDown={() => setTouching(true)}
            onPointerUp={() => setTouching(false)}
            onPointerCancel={() => setTouching(false)}
            onPointerLeave={() => setTouching(false)}>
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
                    ? moving && chosen.length
                      ? 'Hold another, or wait to go on'
                      : 'Press and hold all that fit'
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

        <div className="onb-foot">
          {!sealed && (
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
          <button type="button" className={`onb-go${question ? ' waits' : ''}`} hidden={at === SEAL || blocked || moving} aria-label={label ?? 'Continue'} onClick={next}>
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
