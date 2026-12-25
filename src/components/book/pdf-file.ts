import type { PDFDocumentLoadingTask } from 'pdfjs-dist/legacy/build/pdf.mjs';

import { toBytes } from '@/lib/pdf-bytes';

export type Pdfjs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');

let loading: Promise<Pdfjs> | undefined;
/** Mozilla's PDF reader. It's large, so it's only fetched when someone opens a PDF. */
function load() {
  loading ??= (async () => {
    // Found here, it runs in the page. Phones can't start a separate worker from the app's own files.
    (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    return import('pdfjs-dist/legacy/build/pdf.mjs');
  })();
  loading.catch(() => (loading = undefined));
  return loading;
}

/** Starts a PDF, asking for each part of the file only when a page needs it. */
export async function startPdf(size: number, read: (from: number, to: number) => Promise<string>, failed: (e: unknown) => void): Promise<{ pdfjs: Pdfjs; task: PDFDocumentLoadingTask }> {
  const pdfjs = await load();
  const range = new pdfjs.PDFDataRangeTransport(size, null);
  range.requestDataRange = (from: number, to: number) => {
    read(from, to).then((text) => range.onDataRange(from, toBytes(text)), failed);
  };
  return { pdfjs, task: pdfjs.getDocument({ range, rangeChunkSize: 64 * 1024, disableAutoFetch: true, disableStream: true, isEvalSupported: false }) };
}
