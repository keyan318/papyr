import { router } from 'expo-router';

import { Alert } from '@/lib/device';
import type { Reading } from '@/lib/model';
import { pickPdf, reopenPdf, type OpenPdf } from '@/lib/open-pdf';
import { currentReader, updateReader } from '@/lib/store';

/** How many places are remembered. Each is a line of text, not a file. */
const MOST = 20;

let open: OpenPdf | undefined;
/** The PDF in hand. It is only ever in memory, so it's gone once Papyr is closed. */
export const pdfInHand = () => open;

const same = (r: Reading, pdf: OpenPdf) => r.name === pdf.name && r.size === pdf.size;
export const placeIn = (pdf: OpenPdf) => currentReader().reading?.find((r) => same(r, pdf));

/** A file's name, made readable. */
export const pdfTitle = (name: string) => name.replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim() || 'Untitled';

/** Opens a PDF to read: the one they were reading if it can still be reached, or else one they choose. */
export async function readPdf(last?: Reading) {
  try {
    const pdf = reopenPdf(last?.uri) ?? (await pickPdf());
    if (!pdf) return;
    open?.close();
    open = pdf;
    router.push('/pdf');
  } catch (e) {
    console.warn('Could not open the PDF', e);
    Alert.alert('Could not open that file', 'Check that it’s on this device, then try again.');
  }
}

/** Lets go of a file. The next one may already be open, so it's named. */
export function putAway(pdf: OpenPdf) {
  if (open !== pdf) return;
  open = undefined;
  pdf.close();
}

/** Remembers the page they've got to, for the next time they open the same file. */
export function keepPlace(pdf: OpenPdf, page: number, pages: number) {
  const others = (currentReader().reading ?? []).filter((r) => !same(r, pdf));
  const { name, size, uri } = pdf;
  updateReader({ reading: [{ name, size, uri, page, pages }, ...others].slice(0, MOST) });
}

export const forget = (gone: Reading) => updateReader({ reading: currentReader().reading?.filter((r) => r !== gone) });
