import type { Book } from './model';

/** Only the website sends covers as pictures so far. Phones have no canvas to draw them on; see cover-picture.web.ts. */
export const sendsCover = (): 'share' | 'copy' | null => null;
export async function drawCover(_book: Book): Promise<Blob> {
  throw new Error('The cover can’t be sent from here yet.');
}
export async function sendCover(_picture: Promise<Blob>, _title: string): Promise<boolean> {
  return false;
}
