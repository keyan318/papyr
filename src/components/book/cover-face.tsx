import { Asset } from 'expo-asset';
import { useEffect, useState } from 'react';

import { titleSize, type lookOf } from '@/lib/covers';

/** The front of the book in the web view. Matches the native BookCover. */
export function CoverFace({ look, loadCover }: { look: ReturnType<typeof lookOf>; loadCover: () => Promise<string> }) {
  const file = look.printed ?? look.painting;
  const photo = look.photo?.id;
  // One from someone else can take a moment to arrive.
  const arrived = !!look.photo?.uri;
  const [loaded, setLoaded] = useState({ photo: '', src: '' });

  useEffect(() => {
    if (!photo) return;
    let wanted = true;
    loadCover().then((src) => wanted && setLoaded({ photo, src }));
    return () => {
      wanted = false;
    };
  }, [photo, arrived, loadCover]);

  const src = file ? Asset.fromModule(file).uri : photo && loaded.photo === photo ? loaded.src : '';
  const pictured = !!file || !!photo;
  const layout = pictured ? look.layout : 'plain';

  return (
    <>
      {src && <img className={`bk-art ${!look.printed && layout === 'band' ? 'is-band' : ''}`} src={src} alt="" draggable={false} />}
      {look.year && <span className="bk-year">{look.year}</span>}
      {!pictured && <span className="bk-ruled" />}
      {!look.printed && (
        <span className={`bk-face is-${layout}`}>
          <span className="bk-name" style={{ font: look.face.css, fontSize: `${titleSize(look.title)}cqw`, lineHeight: 1.18 }}>
            {look.title}
          </span>
          {look.byline && <span className="bk-byline">{look.byline}</span>}
        </span>
      )}
      <span className="bk-sheen" />
      <span className={`bk-hinge ${pictured ? 'is-soft' : ''}`} />
    </>
  );
}
