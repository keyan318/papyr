import type { CSSProperties } from 'react';

import { SEA } from '@/components/landing/art';
import { Drawing, Page } from '@/components/landing/opening';
import { over } from '@/components/landing/story';
import { HUES } from '@/lib/company';

/** Each person writes their lines between `from` and `to`. They overlap, as they would on a page several people have open. */
const WRITERS = [
  { name: 'Ana', from: 0.06, to: 0.5, lines: ['First swim before', 'breakfast. The water', 'was perfect.'] },
  { name: 'Leo', from: 0.24, to: 0.66, lines: ['It was freezing.', 'I was very brave.'] },
  { name: 'Sam', from: 0.44, to: 0.9, lines: ['You screamed, Leo.', 'The whole beach', 'heard you.'] },
];

const hue = (i: number) => ({ '--hue': HUES[i] }) as CSSProperties;

/** One page with three people writing on it at once, each with their own coloured caret, as it looks in the app. */
export function Together() {
  return (
    <section className="lp-scene is-together" data-scene="together" style={{ '--hold': 300 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Write one journal together</h2>
          <p>Invite up to four people. Everyone writes on the same pages at the same time, and you see each other’s words as they’re written.</p>
          <p>They join with a link you send and a free account. Your other journals stay closed to them.</p>
        </div>
        <div className="lp-desk" aria-hidden="true">
          <div className="lp-peers">
            {WRITERS.map(({ name, from }, i) => (
              <span key={name} className="lp-t" style={{ ...over(from - 0.06, from - 0.02), ...hue(i) }}>
                <b>{name}</b> this page
              </span>
            ))}
          </div>
          <div className="lp-shared">
            <Page folio={12}>
              <span className="lp-date">The week at the sea</span>
              {WRITERS.map(({ name, from, to, lines }, i) => {
                const each = (to - from) / lines.length;
                return (
                  <p key={name} className="lp-hand" style={hue(i)}>
                    {lines.map((line, n) => (
                      <span key={line} className={`lp-typed lp-t ${n ? '' : 'is-first'} ${n === lines.length - 1 ? 'is-last' : ''}`} style={over(from + each * n, from + each * (n + 1))}>
                        <span>{line}</span>
                        <i data-name={name} />
                      </span>
                    ))}
                  </p>
                );
              })}
              <span className="lp-photo lp-t" style={over(0.86, 0.98, { '--turn': '5deg' })}>
                <Drawing svg={SEA} />
              </span>
            </Page>
          </div>
        </div>
      </div>
    </section>
  );
}
