import { useEffect, useState } from 'react';

import { Bust } from '@/components/landing/bust';
import type { Story } from '@/components/landing/story';

/** What Marcus says as each part of the page arrives. */
const LINES: Record<string, string> = {
  opening: 'I’m Marcus. Scroll down and I’ll open it for you.',
  opened: 'Keep scrolling. I’ll turn the pages.',
  covers: 'Go on, give it a name.',
  together: 'I wrote mine alone. This looks more fun.',
  templates: 'Yes, I lift. Philosophy, mostly.',
  guides: 'I had good teachers. Choose one of yours.',
  places: 'They have Rome. I checked.',
  reading: 'That’s my diary. Go on, you may read it.',
  share: 'Some pages are better given away.',
  music: 'No lyre? Fine. I like this one too.',
};
const POKED = ['Careful with the toga.', 'One sentence a day is plenty.', 'I kept a journal too. It went rather well.', 'Yes, the beard is real.', 'You could be writing right now.'];

/** Marcus, keeping people company down the page. He ducks while one part gives way to the next, and hops when he's tapped. */
export function Mascot({ story, scene: at }: { story: Story; scene: string }) {
  const [opened, setOpened] = useState(false);
  useEffect(() => story.on('opening', (p) => setOpened(p > 0.15)), [story]);
  const scene = at === 'opening' && opened ? 'opened' : at;
  const [pokes, setPokes] = useState({ scene, count: 0 });
  const count = pokes.scene === scene ? pokes.count : 0;
  const line = count ? POKED[(count - 1) % POKED.length] : LINES[scene];
  return (
    <div className={`lp-mascot ${line ? '' : 'is-away'}`}>
      <button type="button" aria-label="Marcus, Papyr’s mascot. Tap to hear from him." tabIndex={line ? undefined : -1} onClick={() => setPokes({ scene, count: count + 1 })}>
        <span key={`${scene}${count}`} className="lp-marcus">
          <Bust />
        </span>
      </button>
      {line && (
        <p key={line} className="lp-bubble" aria-live="polite">
          {line}
        </p>
      )}
    </div>
  );
}
