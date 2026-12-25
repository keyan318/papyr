/**
 * Packs small copies of the cover artwork, and the covers' lettering, for src/lib/card.ts to draw with on the web server,
 * where it can't open files. Run it on a Mac after changing a cover or a cover font: node scripts/covers/card.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const WIDTH = 420;
const FONTS = {
  young: 'young-serif/400Regular/YoungSerif_400Regular.ttf',
  garamond: 'eb-garamond/700Bold/EBGaramond_700Bold.ttf',
  hanken: 'hanken-grotesk/600SemiBold/HankenGrotesk_600SemiBold.ttf',
  courier: 'courier-prime/700Bold/CourierPrime_700Bold.ttf',
  caveat: 'caveat/700Bold/Caveat_700Bold.ttf',
};

const folder = mkdtempSync(join(tmpdir(), 'papyr-card-'));
const small = (from) =>
  Object.fromEntries(
    readdirSync(from)
      .filter((f) => f.endsWith('.jpg'))
      .sort()
      .map((f) => {
        const to = join(folder, f);
        execFileSync('sips', ['--resampleWidth', String(WIDTH), '-s', 'formatOptions', '68', join(from, f), '--out', to], { stdio: 'ignore' });
        return [f.replace('.jpg', ''), readFileSync(to, 'base64')];
      }),
  );
const packed = {
  paintings: small('assets/covers/paintings'),
  guides: small('assets/covers/guides'),
  fonts: Object.fromEntries(Object.entries(FONTS).map(([id, file]) => [id, readFileSync(join('node_modules/@expo-google-fonts', file), 'base64')])),
};
rmSync(folder, { recursive: true });
writeFileSync('src/lib/card-art.json', `${JSON.stringify(packed, null, 1)}\n`);
