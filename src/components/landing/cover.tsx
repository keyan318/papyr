import type { CSSProperties } from 'react';

export type Wrap = { art: string; cloth: string; ink: string };
/** The website's own light copies of the paintings, with the binding each one brings in the app. */
export const WRAPS: (Wrap & { id: string; name: string })[] = [
  { id: 'wave', name: 'The Great Wave, Hokusai', cloth: '#1F3A5F', ink: '#FFFFFF', art: file(require('@/assets/landing/wave.webp')) },
  { id: 'irises', name: 'Irises, Van Gogh', cloth: '#2E4A8C', ink: '#FFFFFF', art: file(require('@/assets/landing/irises.webp')) },
  { id: 'harvest', name: 'The Harvesters, Bruegel', cloth: '#C98F2B', ink: '#1E1A10', art: file(require('@/assets/landing/harvest.webp')) },
  { id: 'boating', name: 'Boating, Manet', cloth: '#0F6068', ink: '#FFFFFF', art: file(require('@/assets/landing/boating.webp')) },
  { id: 'maria', name: 'Ia Orana Maria, Gauguin', cloth: '#B23A2A', ink: '#FFFFFF', art: file(require('@/assets/landing/maria.webp')) },
  { id: 'pitcher', name: 'Young Woman with a Water Pitcher, Vermeer', cloth: '#1F3560', ink: '#FFFFFF', art: file(require('@/assets/landing/pitcher.webp')) },
  { id: 'cypress', name: 'Cypresses, Van Gogh', cloth: '#2F4A3A', ink: '#FFFFFF', art: file(require('@/assets/landing/cypress.webp')) },
  { id: 'moon', name: 'Two Men Contemplating the Moon, Friedrich', cloth: '#3B2A28', ink: '#FFFFFF', art: file(require('@/assets/landing/moon.webp')) },
];
export const ROSES: Wrap = { cloth: '#2F6B4F', ink: '#FFFFFF', art: file(require('@/assets/landing/roses.webp')) };

/** On the web a picture is given as its address and size. */
export function file(picture: unknown): string {
  return typeof picture === 'string' ? picture : (picture as { uri: string }).uri;
}

/** The front of a journal, bound the way the app binds one: a painting over a band of cloth. */
export function Cover({ wrap, title, font }: { wrap: Wrap; title: string; font?: string }) {
  return (
    <span className="lp-cover" style={{ '--cloth': wrap.cloth, '--stamp': wrap.ink } as CSSProperties}>
      <img src={wrap.art} alt="" draggable={false} />
      <span className="lp-band">
        <span className={title.length > 24 ? 'is-long' : undefined} style={{ fontFamily: font }}>
          {title}
        </span>
      </span>
      <span className="lp-hinge" />
    </span>
  );
}
