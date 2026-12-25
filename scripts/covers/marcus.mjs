/** Draws the cover of Marcus's journal. Run with a folder that has Playwright in it: node scripts/covers/marcus.mjs <path to playwright-core> */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const root = new URL('../../', import.meta.url);
const { chromium } = createRequire(import.meta.url)(process.argv[2]);
const { MARCUS } = await import(new URL('src/components/onboarding/marcus.ts', root));
const font = readFileSync(new URL('node_modules/@expo-google-fonts/young-serif/400Regular/YoungSerif_400Regular.ttf', root)).toString('base64');

const html = `<style>
@font-face{font-family:Y;src:url(data:font/ttf;base64,${font})}
*{margin:0;box-sizing:border-box}
body{width:828px;height:1200px;background:#123F42;color:#F4F1E8;font-family:Y;position:relative;overflow:hidden}
i{position:absolute;left:0;right:0;height:26px;background:#EDB63C}
i::after{content:'';position:absolute;inset:9px 0;background:#123F42}
h1{position:absolute;left:100px;top:118px;font-weight:400;font-size:128px;line-height:1.08}
p{position:absolute;left:104px;top:424px;font-size:38px;color:#CFE0DC}
.m{position:absolute;left:50%;bottom:26px;width:620px;margin-left:-290px}
.m svg{display:block;width:100%;height:auto}
</style><h1>Marcus’s<br>journal</h1><p>Questions from the Meditations</p><div class="m">${MARCUS.calm}</div><i style="top:0"></i><i style="bottom:0"></i>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 828, height: 1200 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
writeFileSync(new URL('assets/covers/guides/marcus.jpg', root), await page.screenshot({ type: 'jpeg', quality: 88 }));
await browser.close();
