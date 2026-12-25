import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { FONT_FILES } from '@/components/book/fonts';
import { lookOf } from '@/lib/covers';
import { mediaIds, type Book, type Page } from '@/lib/model';
import { bookHtml, SHEET } from '@/lib/print';
import { loadPreview } from '@/lib/store';

const web = Platform.OS === 'web';

/** A bundled file as something a printed page can hold: it can't open files by path. */
async function inlined(file: number, mime: string) {
  const asset = Asset.fromModule(file);
  if (web) return asset.uri;
  await asset.downloadAsync();
  return `data:${mime};base64,${await new File(asset.localUri ?? asset.uri).base64()}`;
}

async function typeset(book: Book, pages: Page[], author: string) {
  const look = lookOf(book);
  const art = look.printed ?? look.painting;
  const cover = art ? await inlined(art, 'image/jpeg') : look.photo && (await loadPreview(book.id, look.photo.id));

  // One at a time, because full-size photos are heavy.
  const pictures = new Map<string, string>();
  for (const id of new Set(pages.flatMap((p) => [...mediaIds(p.doc)]))) pictures.set(id, await loadPreview(book.id, id));

  const used = JSON.stringify(pages.map((p) => p.doc)) + look.face.css;
  const faces = FONT_FILES.filter(([family]) => ['Literata', 'Young Serif', 'Hanken Grotesk'].includes(family) || used.includes(family));
  const fonts = await Promise.all(
    faces.map(async ([family, weight, style, file]) => `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url("${await inlined(file, 'font/ttf')}")}`),
  );
  return bookHtml({ book, pages, author }, { cover: cover || undefined, pictures, fonts: fonts.join('') });
}

/** Makes a PDF of the chosen pages and hands it to the phone's share sheet. */
export async function shareBook(book: Book, pages: Page[], author: string) {
  if (web) {
    // Browsers make PDFs from their own print window, so the book opens in a tab with that on top.
    const tab = window.open('', '_blank');
    if (!tab) throw new Error('Allow pop-ups for this page, then try again.');
    try {
      tab.document.write(await typeset(book, pages, author));
    } catch (e) {
      tab.close();
      throw e;
    }
    tab.document.close();
    await Promise.all([tab.document.fonts.ready, ...[...tab.document.images].map((i) => i.decode().catch(() => {}))]);
    tab.print();
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available on this device.');
  // The PDF is asked for as data because the print module saves its file in a folder this app may not read.
  const { base64 } = await Print.printToFileAsync({ html: await typeset(book, pages, author), ...SHEET, margins: { top: 0, right: 0, bottom: 0, left: 0 }, base64: true });
  if (!base64) throw new Error('The PDF came out empty. Please try again.');
  // The file's name is what people will see, so it carries the book's.
  const name = book.title.replace(/[^\p{L}\p{N} '’,-]/gu, '').trim().slice(0, 60) || 'Journal';
  const named = new File(Paths.cache, `${name}.pdf`);
  named.create({ overwrite: true });
  await named.write(base64, { encoding: 'base64' });
  await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Share ${book.title}` });
}
