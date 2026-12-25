/** What a shared journal's page says about its picture. Kept apart from card.ts, whose artwork must stay on the server. */
import type { Dressed } from './model';

/** The shape chats give the picture most room in. */
export const CARD = { width: 1200, height: 630 };

/** Changes whenever the cover does, so a chat that kept the old picture asks for the new one. */
export function cardVersion({ title, cloth, ink, guideId, cover }: Dressed) {
  let n = 5381;
  for (const char of JSON.stringify([title, cloth, ink, guideId, cover])) n = (Math.imul(n, 33) ^ char.codePointAt(0)!) >>> 0;
  return n.toString(36);
}
