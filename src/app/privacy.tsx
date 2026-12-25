import { router } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { StatusBar } from 'expo-status-bar';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, Button, Heading, Subhead } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { CONTACT } from '@/lib/site';

export const generateMetadata: GenerateMetadataFunction = async () => ({ title: 'Privacy | Papyr', description: 'What Papyr keeps, where it is kept, and how to delete it.' });

const PARTS: { title: string; text: string[] }[] = [
  {
    title: 'What stays with you',
    text: [
      'Your journals, photos, videos, your name, your birthday if you add it, and your answers in the welcome are kept on your phone. On the website, they’re kept in your browser, on the device you write on. They aren’t sent to us, with or without an account. If your device makes its own backups, they may be included in those.',
      'When you open a PDF to read, Papyr shows it straight from your device. It isn’t uploaded, and no copy is kept. Papyr only remembers the file’s name and the page you reached.',
      'On the website, clearing your browser’s data for Papyr deletes your journals. You can save a copy of them from Settings.',
      'Papyr has no ads and doesn’t track how you use it.',
    ],
  },
  {
    title: 'Your account',
    text: ['Papyr asks you to make an account when you start, and you need one to share journals by link. We keep your email address, and your password in a scrambled form we can’t read. If you use Google, we get your name, email address and profile picture address from Google instead of a password.'],
  },
  {
    title: 'If you share a journal by link',
    text: [
      'A copy of the pages you choose goes online, with their photos and videos, the cover, and the name you put on it. Anyone who has the link can open it, so share it with care. Photos are sent as smaller copies without details such as where they were taken. Videos are sent as they are, and may still carry those details.',
      'You can stop sharing at any time, and the copy is deleted.',
    ],
  },
  {
    title: 'Who helps us run Papyr',
    text: ['Supabase stores accounts and shared journals. Expo hosts this website, and GitHub hosts the app download. Like most websites, they may log visits, including your IP address. We don’t sell your information.'],
  },
  {
    title: 'How to delete your account',
    text: [
      'In Papyr, open Profile and choose Delete account. Your account and every journal you shared are deleted straight away. The journals on your device stay until you delete them, remove the app, or clear your browser’s data.',
      'If you no longer have the app, start writing on this website and log in to do this.',
    ],
  },
  {
    title: 'Questions',
    text: ['Write to us on Papyr’s GitHub page. Messages there are public, so leave out anything private.'],
  },
];

/** The privacy policy, read in the app and on the website. */
export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  // On the website the front page isn't part of the app's own navigation, so it is opened afresh.
  const leave = () => (Platform.OS === 'web' && !router.canGoBack() ? window.location.assign('/') : router.back());
  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 48 }]}>
      <StatusBar style="dark" />
      <View style={styles.back}>
        <Button kind="quiet" label={Platform.OS === 'web' ? 'Papyr home' : 'Back'} onPress={leave} />
      </View>
      <View style={styles.part}>
        <Heading>Privacy</Heading>
        <Body>Last changed 26 December 2026.</Body>
      </View>
      {PARTS.map(({ title, text }) => (
        <View key={title} style={styles.part}>
          <Subhead>{title}</Subhead>
          {text.map((t) => (
            <Body key={t}>{t}</Body>
          ))}
        </View>
      ))}
      <View style={styles.back}>
        <Button kind="quiet" label="Open GitHub" onPress={() => Linking.openURL(CONTACT)} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 24, gap: 28 },
  part: { gap: 8 },
  // Lines the words of the button up with the text.
  back: { alignSelf: 'flex-start', marginLeft: -20 },
});
