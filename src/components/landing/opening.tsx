import type { CSSProperties, ReactNode } from 'react';

import { CAKE, SEA } from '@/components/landing/art';
import { Cover, WRAPS } from '@/components/landing/cover';
import { during, over, type Story } from '@/components/landing/story';

export const Drawing = ({ svg }: { svg: string }) => <span className="lp-drawing" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;

/** One leaf of the journal: it turns over between `from` and `to`. Those nearer the front lie on top. */
export function Leaf({ from, to, lift, front, back }: { from: number; to: number; lift: number; front: ReactNode; back: ReactNode }) {
  return (
    <div className="lp-leaf lp-t" style={over(from, to, { '--lift': `${lift}px` })}>
      <div className="lp-face">{front}</div>
      <div className="lp-face is-back">{back}</div>
    </div>
  );
}

export const Page = ({ children, folio }: { children?: ReactNode; folio?: number }) => (
  <div className="lp-page">
    {children}
    {folio && <span className="lp-folio">{folio}</span>}
  </div>
);

/** Handwriting that is written as the page is scrolled. */
function Written({ lines, from, to }: { lines: string[]; from: number; to: number }) {
  const each = (to - from) / lines.length;
  return (
    <p className="lp-hand">
      {lines.map((line, i) => (
        <span key={line} className="lp-line lp-t is-even" style={over(from + each * i, from + each * (i + 1))}>
          {line}
        </span>
      ))}
    </p>
  );
}

const FLUTTER = [0, 1, 2, 3];

/** The first screen: a closed journal that opens, fills with writing and turns its pages. */
export function Opening({ story, download }: { story: Story; download: ReactNode }) {
  return (
    <section className="lp-scene is-opening" data-scene="opening" style={{ '--hold': 480 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <div className="lp-hero lp-say" style={during(-1, 0.13)} onFocus={(e) => e.target.matches(':focus-visible') && story.go('opening', 0, false)}>
            <h1>A journal for everything worth remembering</h1>
            <p>Papyr looks, opens and turns like a real book.</p>
            {download}
          </div>
          <div className="lp-caption lp-say" style={during(0.17, 0.42)}>
            <h2>Write on real pages</h2>
            <p>Pick a typeface or handwriting. Your words settle onto ruled paper, and when a page is full, you turn it.</p>
          </div>
          <div className="lp-caption lp-say" style={during(0.47, 0.72)}>
            <h2>Keep the whole day, not just the photo</h2>
            <p>Set photos and videos beside the words that explain them.</p>
          </div>
          <div className="lp-caption lp-say" style={during(0.78, 2)}>
            <h2>Then read it all back</h2>
            <p>A year of your life, page by page. If you’d like it on paper too, make a PDF.</p>
          </div>
        </div>

        <div className="lp-desk" aria-hidden="true">
          <div className="lp-book lp-t" style={over(0.04, 0.2)}>
            <div className="lp-shadow" />
            <div className="lp-board" />
            <div className="lp-block" />
            <div className="lp-fore" />
            <div className="lp-under">
              <Page folio={214}>
                <span className="lp-date">31 December</span>
                <Written from={0.85} to={0.96} lines={['The last page.', 'I read it all back', 'tonight, and I’d', 'forgotten half of it.', 'I’m so glad I wrote', 'it down.']} />
              </Page>
            </div>
            {FLUTTER.map((i) => (
              <Leaf key={i} from={0.7 + (3 - i) * 0.025} to={0.79 + (3 - i) * 0.025} lift={1 + i * 0.6} front={<Page><i className="lp-scribble" /></Page>} back={<Page><i className="lp-scribble" /></Page>} />
            ))}
            <Leaf
              from={0.66}
              to={0.77}
              lift={4}
              front={
                <Page folio={3}>
                  <span className="lp-date">14 August</span>
                  <p className="lp-hand">Dad turned 60</p>
                  <span className="lp-photo is-video lp-t" style={over(0.53, 0.61, { '--turn': '4deg' })}>
                    <Drawing svg={CAKE} />
                    <i />
                  </span>
                  <p className="lp-hand is-small">He pretended not to cry. We all saw.</p>
                </Page>
              }
              back={<Page><i className="lp-scribble" /></Page>}
            />
            <Leaf
              from={0.4}
              to={0.51}
              lift={5}
              front={
                <Page folio={1}>
                  <span className="lp-date">3 January</span>
                  <Written from={0.19} to={0.37} lines={['The sea was loud', 'this morning.', 'I walked until my', 'hands went cold,', 'and for once I wasn’t', 'thinking about', 'Monday.']} />
                </Page>
              }
              back={
                <Page folio={2}>
                  <span className="lp-photo is-large lp-t" style={over(0.48, 0.57, { '--turn': '-4deg' })}>
                    <Drawing svg={SEA} />
                  </span>
                  <p className="lp-hand">Mia’s first sea</p>
                  <p className="lp-hand is-small">She laughed at every single wave.</p>
                </Page>
              }
            />
            <Leaf from={0.04} to={0.19} lift={8} front={<Cover wrap={WRAPS[0]} title="A year by the sea" />} back={<div className="lp-end"><span className="lp-plate">This journal belongs to<b className="lp-hand">Ana</b></span></div>} />
          </div>
        </div>
      </div>
    </section>
  );
}
