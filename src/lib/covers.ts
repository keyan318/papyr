/** What covers are made of: paintings, lettering, and the artwork printed on guided journals. Shared with the book's web view. */
import { creditOf, guideById } from './guided';
import type { Cover, CoverLayout, Dressed } from './model';

type Painting = { id: string; title: string; artist: string; year: string; cloth: string; ink: string; image: number };

const white = '#FFFFFF';
/** Public-domain works from The Met's Open Access collection (CC0). Each brings a binding colour that suits it. */
export const PAINTINGS: Painting[] = [
  { id: 'wave', title: 'The Great Wave', artist: 'Katsushika Hokusai', year: 'about 1831', cloth: '#1F3A5F', ink: white, image: require('@/assets/covers/paintings/wave.jpg') },
  { id: 'cypress', title: 'Cypresses', artist: 'Vincent van Gogh', year: '1889', cloth: '#2F4A3A', ink: white, image: require('@/assets/covers/paintings/cypress.jpg') },
  { id: 'moon', title: 'Two Men Contemplating the Moon', artist: 'Caspar David Friedrich', year: 'about 1825–30', cloth: '#3B2A28', ink: white, image: require('@/assets/covers/paintings/moon.jpg') },
  { id: 'irises', title: 'Irises', artist: 'Vincent van Gogh', year: '1890', cloth: '#2E4A8C', ink: white, image: require('@/assets/covers/paintings/irises.jpg') },
  { id: 'northeaster', title: 'Northeaster', artist: 'Winslow Homer', year: '1895', cloth: '#24363F', ink: white, image: require('@/assets/covers/paintings/northeaster.jpg') },
  { id: 'beeches', title: 'The Beeches', artist: 'Asher Brown Durand', year: '1845', cloth: '#3A2C17', ink: white, image: require('@/assets/covers/paintings/beeches.jpg') },
  { id: 'maria', title: 'Ia Orana Maria', artist: 'Paul Gauguin', year: '1891', cloth: '#B23A2A', ink: white, image: require('@/assets/covers/paintings/maria.jpg') },
  { id: 'cypresses', title: 'Wheat Field with Cypresses', artist: 'Vincent van Gogh', year: '1889', cloth: '#4A6653', ink: white, image: require('@/assets/covers/paintings/cypresses.jpg') },
  { id: 'toledo', title: 'View of Toledo', artist: 'El Greco', year: 'about 1599–1600', cloth: '#22302F', ink: white, image: require('@/assets/covers/paintings/toledo.jpg') },
  { id: 'canal', title: 'Venice, from the Porch of Madonna della Salute', artist: 'J. M. W. Turner', year: 'about 1835', cloth: '#2C5C8A', ink: white, image: require('@/assets/covers/paintings/canal.jpg') },
  { id: 'roses', title: 'Roses', artist: 'Vincent van Gogh', year: '1890', cloth: '#2F6B4F', ink: white, image: require('@/assets/covers/paintings/roses.jpg') },
  { id: 'harvest', title: 'The Harvesters', artist: 'Pieter Bruegel the Elder', year: '1565', cloth: '#C98F2B', ink: '#1E1A10', image: require('@/assets/covers/paintings/harvest.jpg') },
  { id: 'rockies', title: 'The Rocky Mountains, Lander’s Peak', artist: 'Albert Bierstadt', year: '1863', cloth: '#34506B', ink: white, image: require('@/assets/covers/paintings/rockies.jpg') },
  { id: 'pitcher', title: 'Young Woman with a Water Pitcher', artist: 'Johannes Vermeer', year: 'about 1662', cloth: '#1F3560', ink: white, image: require('@/assets/covers/paintings/pitcher.jpg') },
  { id: 'boating', title: 'Boating', artist: 'Édouard Manet', year: '1874', cloth: '#0F6068', ink: white, image: require('@/assets/covers/paintings/boating.jpg') },
  { id: 'oxbow', title: 'The Oxbow', artist: 'Thomas Cole', year: '1836', cloth: '#4A4A32', ink: white, image: require('@/assets/covers/paintings/oxbow.jpg') },
  { id: 'oleanders', title: 'Oleanders', artist: 'Vincent van Gogh', year: '1888', cloth: '#59661A', ink: white, image: require('@/assets/covers/paintings/oleanders.jpg') },
  { id: 'whalers', title: 'Whalers', artist: 'J. M. W. Turner', year: 'about 1845', cloth: '#D9CDA6', ink: '#3A2C17', image: require('@/assets/covers/paintings/whalers.jpg') },
  { id: 'circus', title: 'Circus Sideshow', artist: 'Georges Seurat', year: '1887–88', cloth: '#3F3358', ink: white, image: require('@/assets/covers/paintings/circus.jpg') },
  { id: 'mont', title: 'Mont Sainte-Victoire', artist: 'Paul Cézanne', year: '1882–85', cloth: '#35604A', ink: white, image: require('@/assets/covers/paintings/mont.jpg') },
];

type GuideArt = { image: number; cloth: string; ink: string; portrait?: string };

/** Finished artwork, title and all, made by scripts/covers. The year on the annual review is set live. */
export const GUIDE_ART: Record<string, GuideArt> = {
  'annual-review': { image: require('@/assets/covers/guides/annual-review.jpg'), cloth: '#070B1F', ink: white, portrait: 'Portrait by CiaPeterson, CC BY-SA 4.0, cropped' },
  'four-corners': { image: require('@/assets/covers/guides/four-corners.jpg'), cloth: '#0B0B0C', ink: '#F4F1EA' },
  'own-the-day': { image: require('@/assets/covers/guides/own-the-day.jpg'), cloth: '#0A0A0A', ink: '#F2F2F0', portrait: 'Portrait by the U.S. Navy, public domain' },
  'daily-experiment': { image: require('@/assets/covers/guides/daily-experiment.jpg'), cloth: '#0B0D10', ink: '#1FA8EC', portrait: 'Portrait by Jamesbrianbounds, CC BY-SA 4.0, cropped and in black and white' },
  proof: { image: require('@/assets/covers/guides/proof.jpg'), cloth: '#FFE600', ink: '#0C0C0C' },
  'like-play': { image: require('@/assets/covers/guides/like-play.jpg'), cloth: '#FBFBFA', ink: '#161616', portrait: 'Portrait by Elias Bizannes, CC BY-SA 2.0, cropped and in black and white' },
  'five-buckets': { image: require('@/assets/covers/guides/five-buckets.jpg'), cloth: white, ink: '#0D0D0D' },
  'reading-people': { image: require('@/assets/covers/guides/reading-people.jpg'), cloth: '#1C2370', ink: '#E2B850', portrait: 'Portrait from Robert Greene’s Flickr, CC BY-SA 2.0, cropped' },
  'past-present-future': { image: require('@/assets/covers/guides/past-present-future.jpg'), cloth: '#18211D', ink: '#EFE9DC', portrait: 'Portrait by Gage Skidmore, CC BY-SA 2.0, cropped' },
  'quiet-mind': { image: require('@/assets/covers/guides/quiet-mind.jpg'), cloth: '#0A0A0B', ink: '#E9E9E7', portrait: 'Portrait by Elias Bizannes, CC BY-SA 2.0, cropped and in black and white' },
  'lifes-task': { image: require('@/assets/covers/guides/lifes-task.jpg'), cloth: '#0C0B09', ink: '#C9AC3F' },
  'anti-vision': { image: require('@/assets/covers/guides/anti-vision.jpg'), cloth: '#050505', ink: white },
  'gym-progress': { image: require('@/assets/covers/guides/gym-progress.jpg'), cloth: '#20242E', ink: '#F6F1E4' },
  'running-progress': { image: require('@/assets/covers/guides/running-progress.jpg'), cloth: '#CF4F33', ink: '#FFF6EA' },
  'coding-notes': { image: require('@/assets/covers/guides/coding-notes.jpg'), cloth: '#4B3A8F', ink: white },
  'brain-dump': { image: require('@/assets/covers/guides/brain-dump.jpg'), cloth: '#FFB8C6', ink: '#2A1A4A' },
  'learning-log': { image: require('@/assets/covers/guides/learning-log.jpg'), cloth: '#F3E7C9', ink: '#17483C' },
  marcus: { image: require('@/assets/covers/guides/marcus.jpg'), cloth: '#123F42', ink: '#F4F1E8' },
  'feels-good': { image: require('@/assets/covers/guides/feels-good.jpg'), cloth: '#1F9D6B', ink: '#0F1430' },
};

export const LAYOUTS: { id: CoverLayout; label: string }[] = [
  { id: 'band', label: 'Colour band' },
  { id: 'plate', label: 'Title plate' },
  { id: 'over', label: 'Full picture' },
];

/** `native` is the font's name in the app, `css` in the web view. */
export const FACES = [
  { id: 'young', label: 'Young Serif', native: 'YoungSerif_400Regular', css: "400 1em 'Young Serif', Georgia, serif" },
  { id: 'garamond', label: 'Garamond', native: 'EBGaramond_700Bold', css: "700 1em 'EB Garamond', Georgia, serif" },
  { id: 'hanken', label: 'Hanken', native: 'HankenGrotesk_600SemiBold', css: "600 1em 'Hanken Grotesk', system-ui, sans-serif" },
  { id: 'courier', label: 'Typewriter', native: 'CourierPrime_700Bold', css: "700 1em 'Courier Prime', monospace" },
  { id: 'caveat', label: 'Handwriting', native: 'Caveat_700Bold', css: "700 1em 'Caveat', cursive" },
];

export const PLAIN: Cover = { layout: 'band', face: 'young', byline: '' };

/** Everything needed to draw a book's cover, whoever designed it. */
export function lookOf(book: Dressed) {
  const guide = book.cover ? undefined : guideById(book.guideId);
  const printed = guide && GUIDE_ART[guide.id];
  const cover = book.cover ?? PLAIN;
  const painting = PAINTINGS.find((p) => p.id === cover.art);
  return {
    title: book.title,
    cloth: printed?.cloth ?? book.cloth,
    ink: printed?.ink ?? book.ink,
    /** Artwork that already carries its own title and credit. */
    printed: printed?.image,
    year: guide?.title.includes('{year}') ? book.title.match(/\d{4}/)?.[0] : undefined,
    painting: painting?.image,
    photo: painting ? undefined : cover.photo,
    layout: cover.layout,
    face: FACES.find((f) => f.id === cover.face) ?? FACES[0],
    byline: cover.byline.trim(),
    credit: creditOf(guide),
  };
}

/** Long titles are set smaller. In hundredths of the cover's width. */
export const titleSize = (title: string) => (title.length <= 14 ? 12.5 : title.length <= 28 ? 10.5 : 8.5);
