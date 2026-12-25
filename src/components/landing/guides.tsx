import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { file } from '@/components/landing/cover';
import type { Story } from '@/components/landing/story';
import { GUIDE_ART } from '@/lib/covers';
import { creditOf, GUIDES, guideTitle, questionCount } from '@/lib/guided';

const ART: Record<string, string> = {
  'annual-review': file(require('@/assets/landing/guide-annual-review.webp')),
  'four-corners': file(require('@/assets/landing/guide-four-corners.webp')),
  'own-the-day': file(require('@/assets/landing/guide-own-the-day.webp')),
  'daily-experiment': file(require('@/assets/landing/guide-daily-experiment.webp')),
  proof: file(require('@/assets/landing/guide-proof.webp')),
  'like-play': file(require('@/assets/landing/guide-like-play.webp')),
  'five-buckets': file(require('@/assets/landing/guide-five-buckets.webp')),
  'reading-people': file(require('@/assets/landing/guide-reading-people.webp')),
  'past-present-future': file(require('@/assets/landing/guide-past-present-future.webp')),
  'quiet-mind': file(require('@/assets/landing/guide-quiet-mind.webp')),
  'lifes-task': file(require('@/assets/landing/guide-lifes-task.webp')),
  'anti-vision': file(require('@/assets/landing/guide-anti-vision.webp')),
  'feels-good': file(require('@/assets/landing/guide-feels-good.webp')),
};
/** The page that shows each journal at its best, where that isn't the first. */
const BEST: Record<string, number> = { 'anti-vision': 1 };
const LAST = GUIDES.length - 1;
/** The shelf stands full for a moment before and after the journals take their turns. */
const REST = 0.06;

/** A shelf of guided journals. Each turns from its spine to its cover, then makes room for the next. */
export function Guides({ story, still }: { story: Story; still: boolean }) {
  const shelf = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const guide = GUIDES[at];

  useEffect(() => {
    const arrange = (f: number) => {
      const row = shelf.current;
      if (!row) return;
      const { width, height } = row.getBoundingClientRect();
      const cover = Math.min(height / 1.45, width * 0.42);
      const thick = Math.min(44, (width - cover) / LAST - 2);
      let x = (width - cover - (thick + 2) * LAST) / 2;
      [...row.children].forEach((child, i) => {
        const near = Math.max(0, 1 - Math.abs(i - f));
        const facing = near * near * (3 - 2 * near);
        const angle = 90 * (1 - facing);
        const book = child as HTMLElement;
        book.style.setProperty('--w', `${cover}px`);
        book.style.setProperty('--thick', `${thick}px`);
        book.style.transform = `translateX(${x + thick * Math.sin((angle * Math.PI) / 180)}px) translateZ(${facing * 40}px) rotateY(${angle}deg)`;
        x += thick + (cover - thick) * facing + 2;
      });
      setAt(Math.round(f));
    };
    if (still) {
      const show = () => arrange(at);
      show();
      window.addEventListener('resize', show);
      return () => window.removeEventListener('resize', show);
    }
    let latest = 0;
    const show = () => arrange(Math.min(1, Math.max(0, (latest - REST) / (1 - REST * 2))) * LAST);
    const off = story.on('guides', (p) => {
      latest = p;
      show();
    });
    window.addEventListener('resize', show);
    return () => {
      off();
      window.removeEventListener('resize', show);
    };
  }, [story, still, at]);

  const open = (i: number) => (still ? setAt(i) : story.go('guides', REST + (i / LAST) * (1 - REST * 2)));

  return (
    <section className="lp-scene is-guides" data-scene="guides" style={{ '--hold': 620 } as CSSProperties}>
      <div className="lp-hold">
        <div className="lp-words">
          <h2>Guided journals, for when you don’t know where to start</h2>
          <p>
            {GUIDES.length} journals with good questions already on their pages, shaped by the ideas of people worth learning from.
          </p>
        </div>
        <div className="lp-shelf">
          <div className="lp-row" ref={shelf}>
            {GUIDES.map((g, i) => (
              <button key={g.id} type="button" className="lp-guide" aria-label={`${guideTitle(g)}. ${creditOf(g)}`} aria-pressed={i === at} onClick={() => open(i)}>
                <span className="lp-spine" style={{ background: GUIDE_ART[g.id].cloth, color: GUIDE_ART[g.id].ink }}>
                  <span>{guideTitle(g)}</span>
                </span>
                <span className="lp-front">
                  <img src={ART[g.id]} alt="" draggable={false} />
                  {g.title.includes('{year}') && <span className="lp-year">{guideTitle(g).match(/\d{4}/)?.[0]}</span>}
                </span>
              </button>
            ))}
          </div>
          <div className="lp-plank" />
        </div>
        <figure className="lp-question" key={guide.id}>
          <blockquote>{guide.sections[0].pages[BEST[guide.id] ?? 0][0]}</blockquote>
          <figcaption>
            <strong>{guideTitle(guide)}</strong>
            <span>{guide.original ? `By ${guide.author}` : creditOf(guide)}</span>
            <span>{questionCount(guide)} questions</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
