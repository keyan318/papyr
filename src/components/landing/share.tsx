import type { CSSProperties, ReactNode } from 'react';

import { ROSES } from '@/components/landing/cover';
import { over } from '@/components/landing/story';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const Mum = () => (
  <span className="lp-pfp" aria-hidden="true">
    <svg viewBox="0 0 40 40">
      <rect width="40" height="40" fill="#F0A97A" />
      <path d="M9 40V20C9 9 14 6 20 6s11 3 11 14v20Z" fill="#3B2630" />
      <path d="M4 42c1-9 8-12 16-12s15 3 16 12Z" fill="#7E2A4B" />
      <path d="M16 25h8v7c-2 3-6 3-8 0Z" fill="#A9694F" />
      <path d="M12.500 18c0-7 15-7 15 0 0 7-3 11-7.500 11s-7.500-4-7.500-11Z" fill="#D79C76" />
      <path d="M12 19c0-9 7-9 9-9 4 0 7 2 7 9-3-1-5-3-6-5-2 3-6 5-10 5Z" fill="#3B2630" />
      <path d="M16.500 23.500q3.500 3 7 0" fill="none" stroke="#9A5440" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  </span>
);

/** One message. It arrives between `from` and `to`, and pushes the ones before it up. */
function Message({ mine, from, to, last, heart, children }: { mine?: boolean; from: number; to: number; last?: boolean; heart?: number; children: ReactNode }) {
  return (
    <div className={`lp-row-of lp-t ${mine ? 'is-mine' : ''} ${last ? 'is-last' : ''}`} style={over(from, to)}>
      {!mine && (last ? <Mum /> : <span className="lp-pfp" />)}
      <div className="lp-said">
        {children}
        {heart && (
          <span className="lp-heart lp-t" style={over(heart, heart + 0.03)}>
            ❤️
          </span>
        )}
      </div>
    </div>
  );
}

const NOTE = 'Made you something. Open it when you’re alone.';

/** A chat between two people: a journal is sent as a link, and the answers come in as the page is scrolled. */
export function Share() {
  return (
    <section className="lp-scene is-share" data-scene="share" style={{ '--hold': 380 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Give someone a journal you wrote for them</h2>
          <p>Tick the pages you want to share and send a link. It opens as a book in their browser, no app needed.</p>
          <p>Everything you don’t share stays with you.</p>
        </div>
        <div className="lp-desk">
          <div className="lp-messenger">
            <div className="lp-who">
              <Icon>
                <path d="M15 5l-7 7 7 7" />
              </Icon>
              <span className="lp-online">
                <Mum />
              </span>
              <div>
                <strong>Mum</strong>
                <span>Active now</span>
              </div>
              <Icon>
                <path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1C11 20 4 13 4 5a1 1 0 0 1 1-1Z" fill="currentColor" />
              </Icon>
              <Icon>
                <path d="M4 7h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM15 11l6-3v8l-6-3Z" fill="currentColor" />
              </Icon>
            </div>

            <div className="lp-thread">
              <p className="lp-when">Today 8:42 PM</p>
              <Message from={-1} to={-0.5} last>
                <p>Did you eat already?</p>
              </Message>
              <Message mine from={-1} to={-0.5}>
                <p>Yes Mum 😄</p>
              </Message>
              <Message mine from={0.2} to={0.25}>
                <p>{NOTE}</p>
              </Message>
              <Message mine last from={0.29} to={0.37}>
                <div className="lp-link">
                  <img src={ROSES.art} alt="" draggable={false} />
                  <div>
                    <strong>Things I never said, Mum</strong>
                    <span>A journal by Ana. Tap to open it.</span>
                    <span>papyr.expo.app</span>
                  </div>
                </div>
              </Message>
              <Message from={0.58} to={0.62}>
                <p>You wrote all of this??</p>
              </Message>
              <Message from={0.67} to={0.71} last heart={0.75}>
                <p>I’m on page 4 and I’m already crying 😭</p>
              </Message>
              <Message mine last from={0.81} to={0.85}>
                <p>Wait until page 9</p>
              </Message>
              <Message from={0.92} to={0.96} last>
                <p>I’m keeping this forever</p>
              </Message>
              <div className="lp-typing" aria-hidden="true" style={{ '--in': 'clamp(0, (var(--p) - 0.44) * 40, 1)', '--out': 'clamp(0, (var(--p) - 0.56) * 40, 1)' } as CSSProperties}>
                <Mum />
                <span>
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            </div>

            <div className="lp-compose" aria-hidden="true">
              <Icon>
                <circle cx="12" cy="12" r="9" fill="currentColor" stroke="none" />
                <path d="M12 8v8M8 12h8" stroke="#fff" />
              </Icon>
              <Icon>
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <path d="M4 17l5-5 4 4 3-3 4 4" />
              </Icon>
              <div className="lp-field">
                <span>Aa</span>
                <b className="lp-t" style={over(0.03, 0.17)}>
                  {NOTE}
                </b>
              </div>
              <Icon>
                <path d="M4 4l17 8-17 8 2.500-8Z" fill="currentColor" />
              </Icon>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
