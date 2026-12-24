import { Asset } from 'expo-asset';

/** Typefaces offered on the page. `family` is what gets saved in the document. */
export const TYPEFACES = [
  { family: 'Literata', label: 'Literata', stack: "'Literata', Georgia, serif" },
  { family: 'EB Garamond', label: 'Garamond', stack: "'EB Garamond', Georgia, serif" },
  { family: 'Young Serif', label: 'Young Serif', stack: "'Young Serif', Georgia, serif" },
  { family: 'Hanken Grotesk', label: 'Hanken', stack: "'Hanken Grotesk', system-ui, sans-serif" },
  { family: 'Caveat', label: 'Handwriting', stack: "'Caveat', cursive" },
  { family: 'Courier Prime', label: 'Typewriter', stack: "'Courier Prime', monospace" },
] as const;

export const typefaceOf = (fontFamily?: string | null) =>
  TYPEFACES.find((t) => fontFamily?.includes(t.family)) ?? TYPEFACES[0];

export const FONT_FILES: [family: string, weight: string, style: string, file: number][] = [
  ['Literata', '400', 'normal', require('@expo-google-fonts/literata/400Regular/Literata_400Regular.ttf')],
  ['Literata', '400', 'italic', require('@expo-google-fonts/literata/400Regular_Italic/Literata_400Regular_Italic.ttf')],
  ['Literata', '700', 'normal', require('@expo-google-fonts/literata/700Bold/Literata_700Bold.ttf')],
  ['Literata', '700', 'italic', require('@expo-google-fonts/literata/700Bold_Italic/Literata_700Bold_Italic.ttf')],
  ['EB Garamond', '400', 'normal', require('@expo-google-fonts/eb-garamond/400Regular/EBGaramond_400Regular.ttf')],
  ['EB Garamond', '400', 'italic', require('@expo-google-fonts/eb-garamond/400Regular_Italic/EBGaramond_400Regular_Italic.ttf')],
  ['EB Garamond', '700', 'normal', require('@expo-google-fonts/eb-garamond/700Bold/EBGaramond_700Bold.ttf')],
  ['EB Garamond', '700', 'italic', require('@expo-google-fonts/eb-garamond/700Bold_Italic/EBGaramond_700Bold_Italic.ttf')],
  ['Young Serif', '400', 'normal', require('@expo-google-fonts/young-serif/400Regular/YoungSerif_400Regular.ttf')],
  ['Hanken Grotesk', '400', 'normal', require('@expo-google-fonts/hanken-grotesk/400Regular/HankenGrotesk_400Regular.ttf')],
  ['Hanken Grotesk', '400', 'italic', require('@expo-google-fonts/hanken-grotesk/400Regular_Italic/HankenGrotesk_400Regular_Italic.ttf')],
  ['Hanken Grotesk', '600', 'normal', require('@expo-google-fonts/hanken-grotesk/600SemiBold/HankenGrotesk_600SemiBold.ttf')],
  ['Caveat', '400', 'normal', require('@expo-google-fonts/caveat/400Regular/Caveat_400Regular.ttf')],
  ['Caveat', '700', 'normal', require('@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf')],
  ['Courier Prime', '400', 'normal', require('@expo-google-fonts/courier-prime/400Regular/CourierPrime_400Regular.ttf')],
  ['Courier Prime', '400', 'italic', require('@expo-google-fonts/courier-prime/400Regular_Italic/CourierPrime_400Regular_Italic.ttf')],
  ['Courier Prime', '700', 'normal', require('@expo-google-fonts/courier-prime/700Bold/CourierPrime_700Bold.ttf')],
  ['Courier Prime', '700', 'italic', require('@expo-google-fonts/courier-prime/700Bold_Italic/CourierPrime_700Bold_Italic.ttf')],
];

let registered = false;
/** Registers the faces; the browser downloads each one only when some text uses it. */
export function registerFonts() {
  if (registered || typeof FontFace === 'undefined') return;
  registered = true;
  for (const [family, weight, style, file] of FONT_FILES) {
    document.fonts.add(new FontFace(family, `url("${Asset.fromModule(file).uri}")`, { weight, style, display: 'swap' }));
  }
}
