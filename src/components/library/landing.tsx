import { Image } from 'expo-image';
import { useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BookCover } from '@/components/library/book-cover';
import { Ledge } from '@/components/library/ledge';
import { Body, Heading, Subhead } from '@/components/library/ui';
import { Mark } from '@/components/onboarding/leaf-opening';
import { fonts, ink, paper } from '@/lib/colors';
import { PAINTINGS } from '@/lib/covers';
import type { Dressed } from '@/lib/model';
import { APK, inChrome, needsChrome } from '@/lib/site';

const dressed = (title: string, art: string, layout: 'band' | 'plate'): Dressed => {
  const { cloth, ink: lettering } = PAINTINGS.find((p) => p.id === art)!;
  return { title, cloth, ink: lettering, cover: { art, layout, face: 'young', byline: '' } };
};
const BIG = dressed('A year by the sea', 'wave', 'band');
const SMALL = dressed('Garden notes', 'irises', 'plate');

const STEPS = [
  'Tap Download for Android on your phone, and wait for the whole file. It’s about 130 MB.',
  'Tap Open when your browser says it has finished.',
  'If Android asks, allow installs from your browser, then go back. It asks because Papyr isn’t on the Play Store.',
  'Tap Install.',
];
const STUCK = [
  'If you see “This file type is not supported”, the file is fine, but the wrong app opened it.',
  'Go to papyr.expo.app in Chrome, download it there, then tap Open. If your phone asks which app to use, choose Package installer.',
];

const never = () => () => {};
/** False while the page is prepared on the server, which can't see the phone. */
const useNeedsChrome = () => useSyncExternalStore(never, () => needsChrome(navigator.userAgent), () => false);

/** Real links, so they can be opened in a new tab. The browser reads `href`, which the phone's types don't know. */
const link = (href: string) => ({ href, accessibilityRole: 'link' as const });

/** The website's front door. Journals are written on a phone; only shared ones are read here. */
export function Landing() {
  const elsewhere = useNeedsChrome();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.logo} accessible accessibilityRole="image" accessibilityLabel="Papyr">
        <Mark size={36} color={ink} />
        <Image source={require('@/assets/images/papyr-wordmark.png')} tintColor={ink} contentFit="contain" style={styles.name} />
      </View>

      <View style={styles.hero}>
        <View style={styles.words}>
          <Heading>Keep a journal worth putting on a shelf</Heading>
          <Body>Choose a cover, write with your photos and videos, and share only the journals you want to. What you write stays on your phone.</Body>
          <Pressable {...link(elsewhere ? inChrome(window.location.host) : APK)} style={({ pressed }) => [styles.download, pressed && styles.pressed]}>
            <Text style={styles.downloadText}>{elsewhere ? 'Open in Chrome to install' : 'Download for Android'}</Text>
          </Pressable>
          {elsewhere && (
            <Body>
              This browser may not be able to install apps. You can also{' '}
              <Text {...link(APK)} style={styles.inline}>
                download it here
              </Text>
              .
            </Body>
          )}
          <Body>Free. There’s no iPhone version yet.</Body>
        </View>
        <View style={styles.shelf}>
          <View style={styles.books}>
            <BookCover book={BIG} width={172} />
            <BookCover book={SMALL} width={118} />
          </View>
          <Ledge />
        </View>
      </View>

      <View style={styles.steps}>
        <Subhead>How to install it</Subhead>
        {STEPS.map((step, i) => (
          <View key={step} style={styles.step}>
            <Text style={styles.number}>{i + 1}.</Text>
            <View style={styles.stepText}>
              <Body>{step}</Body>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.steps}>
        <Subhead>If it won’t open</Subhead>
        {STUCK.map((line) => (
          <Body key={line}>{line}</Body>
        ))}
      </View>

      <View style={styles.foot}>
        <Body>Did a friend share a journal with you? Open the link they sent.</Body>
        <Text {...link('/privacy')} style={styles.link}>
          Privacy
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { width: '100%', maxWidth: 960, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 24, paddingBottom: 48, gap: 48 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // The picture has empty room above the letters.
  name: { width: 100, height: 40, marginTop: -8 },
  hero: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 48 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 320, maxWidth: 480, gap: 16 },
  download: { minHeight: 52, paddingHorizontal: 24, borderRadius: 4, backgroundColor: ink, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginTop: 8 },
  downloadText: { fontFamily: fonts.sansBold, fontSize: 17, color: '#FFFFFF' },
  inline: { fontFamily: fonts.sansBold, color: ink, textDecorationLine: 'underline' },
  pressed: { opacity: 0.75 },
  shelf: { flexGrow: 1, flexShrink: 1, flexBasis: 320 },
  books: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 22 },
  steps: { gap: 12, maxWidth: 560 },
  step: { flexDirection: 'row', gap: 8 },
  number: { width: 20, fontFamily: fonts.sansBold, fontSize: 16, lineHeight: 23, color: ink },
  stepText: { flex: 1 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  link: { fontFamily: fonts.sansBold, fontSize: 16, lineHeight: 23, paddingVertical: 10, color: ink, textDecorationLine: 'underline' },
});
