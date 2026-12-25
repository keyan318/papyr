import type { OpenPdf } from '@/lib/open-pdf';
import { toText } from '@/lib/pdf-bytes';

export type { OpenPdf };

/** Asks for a PDF. The browser lends the file itself, so it's read from where it is and nothing is uploaded or copied. */
export function pickPdf(): Promise<OpenPdf | undefined> {
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'application/pdf,.pdf' });
    input.oncancel = () => resolve(undefined);
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(
        file && {
          name: file.name,
          size: file.size,
          read: async (from, to) => toText(new Uint8Array(await file.slice(from, to).arrayBuffer())),
          close: () => {},
        },
      );
    };
    input.click();
  });
}

/** Browsers don't let a site go back to a file without being given it again. */
export const reopenPdf = (_uri?: string): OpenPdf | undefined => undefined;
