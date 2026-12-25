/**
 * The picture a chat shows for a shared journal. They're drawn ahead of time, into public/cards, because the website's server has
 * too little time to draw one when it's asked for. So they show the artwork without the journal's own title, which chats write below.
 * A new painting, guide or cloth needs a picture there too: the code that drew these is src/lib/card.ts as of commit 8c6c335.
 */
import { GUIDE_ART, PAINTINGS } from './covers';
import type { Dressed } from './model';

const CARD = { width: 1200, height: 630, type: 'image/jpeg' };
const CLOTHS = ['2f49a6', '1d5b4c', '7e2a4b', 'edb02e', 'f0a9b4', '8fc1dc'];

/** `photo` is the address of the writer's own, when the cover has one. */
export function cardOf({ title, cloth, guideId, cover }: Dressed, site: string, photo?: string) {
  const alt = `The cover of ${title}`;
  const painting = PAINTINGS.find((p) => p.id === cover?.art)?.id;
  if (!painting && photo) return { url: photo, alt };
  const guide = !cover && guideId && Object.hasOwn(GUIDE_ART, guideId) ? guideId : undefined;
  const plain = cloth.slice(1).toLowerCase();
  return { url: `${site}/cards/${painting ?? guide ?? (CLOTHS.includes(plain) ? plain : CLOTHS[0])}.jpg`, ...CARD, alt };
}
