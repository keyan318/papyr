import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import { SEA } from '@/components/landing/art';
import { file } from '@/components/landing/cover';
import { Drawing } from '@/components/landing/opening';
import type { Story } from '@/components/landing/story';
import { pieces } from '@/lib/paint-code';
import { TEMPLATES } from '@/lib/templates';

const ART: Record<string, string> = {
  'gym-progress': file(require('@/assets/landing/template-gym-progress.webp')),
  'running-progress': file(require('@/assets/landing/template-running-progress.webp')),
  'coding-notes': file(require('@/assets/landing/template-coding-notes.webp')),
  'brain-dump': file(require('@/assets/landing/template-brain-dump.webp')),
  'learning-log': file(require('@/assets/landing/template-learning-log.webp')),
};

const TRAINED = [2, 4, 7, 9, 11, 14, 16, 18, 21];
const WEEKS = [8, 11, 10, 14, 13, 17, 19, 22];
const CODE = `import random

secret = random.randint(1, 100)

while True:
    guess = int(input("Guess: "))
    if guess < secret:
        print("Too low!")
    elif guess > secret:
        print("Too high!")
    else:
        print("You got it!")
        break`;

const Asked = ({ children, answer }: { children: ReactNode; answer: string }) => (
  <>
    <b className="lp-asked">{children}</b>
    <p className="lp-hand is-small">{answer}</p>
  </>
);

/** A page from the middle of each one, as it looks in the app. */
const PAGES: Record<string, ReactNode> = {
  'gym-progress': (
    <>
      <b className="lp-month">September</b>
      <span className="lp-days">
        {Array.from({ length: 30 }, (_, i) => (
          <i key={i} className={TRAINED.includes(i + 1) ? 'is-on' : ''}>
            {i + 1}
          </i>
        ))}
      </span>
      <span className="lp-logged">
        <b>Barbell squat</b>70 × 8, 75 × 8, 80 × 6 kg
      </span>
      <span className="lp-logged">
        <b>Bench press</b>55 × 8, 57.5 × 8, 60 × 5 kg
      </span>
      <span className="lp-logged">
        <b>Pull-ups</b>9, 8, 6 reps
      </span>
    </>
  ),
  'running-progress': (
    <>
      <span className="lp-far">
        <b>7.4</b> km
      </span>
      <span className="lp-pace">41:26, at 5:36 per km</span>
      <span className="lp-bars">
        {WEEKS.map((far, i) => (
          <i key={i} style={{ height: `${(far / 22) * 100}%` }} />
        ))}
      </span>
      <span className="lp-route">
        <Drawing svg={SEA} />
      </span>
      <p className="lp-hand is-small">Out along the harbour. Legs felt light.</p>
    </>
  ),
  'coding-notes': (
    <>
      <span className="lp-code">
        <b>Python</b>
        <code>
          {pieces(CODE, 'python').map(([kind, text], i) => (
            <span key={i} className={kind && `t-${kind}`}>
              {text}
            </span>
          ))}
        </code>
      </span>
      <Asked answer="A while loop can run for ever, as long as something inside it can break out.">What did I learn?</Asked>
    </>
  ),
  'brain-dump': (
    <>
      <Asked answer="Call the dentist. Rent on Friday. Did I reply to Sam? That song from the shop. Learn to make bread. Why am I so tired?">What’s on your mind?</Asked>
      <Asked answer="Dentist. Rent. The rest can wait.">Which of these needs you this week?</Asked>
    </>
  ),
  'learning-log': (
    <>
      <Asked answer="Bread rises because yeast eats sugar and breathes out gas.">What did I learn?</Asked>
      <Asked answer="It’s a balloon made of dough.">How would I explain it to a friend?</Asked>
      <Asked answer="Saturday’s pizza.">Where will I use it?</Asked>
    </>
  ),
};
const SAYS: Record<string, string> = {
  'gym-progress': 'Log weight and reps in kg or lb, from almost 900 exercises. Add progress photos, and see the days you trained.',
  'running-progress': 'Track distance, time and pace. Add a Strava screenshot or a photo of the route.',
  'coding-notes': 'Paste your code and it’s set in colour. Write down what it taught you.',
  'brain-dump': 'Tip everything out of your head, then pick what matters.',
  'learning-log': 'One page for each thing you learn, in your own words.',
};
const LAST = TEMPLATES.length - 1;

/** The templates, side by side. Whichever is chosen, by scrolling or by hand, lies open at one of its pages. */
export function Templates({ story, still }: { story: Story; still: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => (still ? undefined : story.on('templates', (p) => setAt(Math.min(LAST, Math.floor(p * TEMPLATES.length))))), [story, still]);
  const { id, title } = TEMPLATES[at];
  const open = (i: number) => (still ? setAt(i) : story.go('templates', (i + 0.5) / TEMPLATES.length));
  return (
    <section className="lp-scene is-templates" data-scene="templates" style={{ '--hold': 320 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Templates for the things you keep up</h2>
          <p>Every new page is ready to fill in, so all you do is turn to it.</p>
          <div className="lp-picks">
            {TEMPLATES.map((t, i) => (
              <button key={t.id} type="button" aria-label={t.title} aria-pressed={i === at} onClick={() => open(i)}>
                <img src={ART[t.id]} alt="" draggable={false} />
              </button>
            ))}
          </div>
          <div className="lp-picked" key={id} aria-live="polite">
            <h3>{title}</h3>
            <p>{SAYS[id]}</p>
          </div>
        </div>
        <div className="lp-desk" aria-hidden="true">
          <div className="lp-pair" key={id}>
            <span className="lp-template">
              <img src={ART[id]} alt="" draggable={false} />
              <span className="lp-hinge" />
            </span>
            <div className="lp-sample">
              <div className="lp-page">{PAGES[id]}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
