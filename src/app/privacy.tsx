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
    title: 'Your journals',
    text: [
      'What you write is kept on your device: on your phone in the app, or in your browser on the website. When you’re signed in, it’s also saved to your account, so you can open it on your other devices. That covers your journals with their photos and videos, your shelves, your name, your birthday if you add it, and your answers in the welcome.',
      'Only your account can open what’s saved online, unless you share a journal or write one with others, as described below. It’s sent over a secure connection and kept on our server, but it isn’t locked with a key that only you have. That means we could technically read it. We don’t, unless you ask us to help with a problem or the law requires it.',
      'Photos are saved online as smaller copies, without details such as where they were taken. Videos are saved as they are, and may still carry those details. The originals stay on the device you added them on.',
      'You can turn this off in Settings. New writing then stays on your device, and what’s already online stays there until you delete the journal or your account. If you were using Papyr before journals were saved online, nothing is sent until you agree.',
      'When you log out, journals saved to your account are hidden on that device, not erased. On a device that isn’t yours, clear the browser’s data for Papyr as well.',
      'If your device makes its own backups, your journals may be included in those.',
      'If you open a guided journal from a link someone sent you and haven’t signed in, your writing stays in that browser tab and is gone when you close it. If you go to sign in, your browser holds it for up to a day so it’s there when you’re back. The person who sent the link can’t see what you write.',
      'When you open a PDF to read, Papyr shows it straight from your device. It isn’t uploaded, and no copy is kept. Papyr only remembers the file’s name and the page you reached.',
      'On the website, clearing your browser’s data for Papyr deletes any journals that aren’t saved to your account. You can also save a copy of them all from Settings.',
      'Papyr has no ads and doesn’t track how you use it.',
    ],
  },
  {
    title: 'Your account',
    text: ['Papyr asks you to make an account when you start, and you need one to save journals online or share them by link. We keep your email address, and your password in a scrambled form we can’t read. If you use Google, we get your name, email address and profile picture address from Google instead of a password.'],
  },
  {
    title: 'If you share a journal by link',
    text: [
      'A copy of the pages you choose goes online, with their photos and videos, the cover, and the name you put on it. Anyone who has the link can open it, so share it with care. Photos are sent as smaller copies without details such as where they were taken. Videos are sent as they are, and may still carry those details.',
      'If you add a song, the file and its name go online with the copy, and anyone who has the link can hear it. Until you share, the song stays on your device; only its name is saved to your account. Share music you have the right to share.',
      'You can stop sharing at any time, and the copy is deleted.',
    ],
  },
  {
    title: 'If you write a journal with others',
    text: [
      'The whole journal goes online: all its writing, titles and cover design, including earlier versions of what was written, and its photos and videos. Photos are sent as smaller copies without details such as where they were taken. Videos are sent as they are, and may still carry those details. Only the people who accept your invitation can open it, so send the link only to them. They see the name you use in Papyr and, while you have the journal open, which page you’re on and where you’re writing. That isn’t saved. Each of them keeps a copy on their own device. A photo or video you take off a page stays online until the journal does.',
      'The journal’s owner, at first the person who started it, can remove someone, who then can’t open it or see anything new. The owner can also stop writing together at any time, and what’s online is deleted. If you were invited, you can leave, and the journal stays online for the others. If the owner deletes the journal from their own shelf while others are writing in it, it stays online and one of the others becomes its owner. Copies already on other people’s devices stay there.',
    ],
  },
  {
    title: 'Who helps us run Papyr',
    text: ['Supabase stores accounts, saved journals, shared journals and journals written with others. Expo hosts this website, and GitHub hosts the app download. Like most websites, they may log visits, including your IP address. The website’s front page has a song from Spotify. When you scroll to it, Spotify’s player loads, and Spotify can see your visit and may use cookies, under its own privacy policy. The rest of Papyr doesn’t use Spotify. We don’t sell your information.'],
  },
  {
    title: 'How to delete your account',
    text: [
      'In Papyr, open Profile and choose Delete account. Your account, everything saved to it, every journal you shared, and every journal written with others that you own are deleted from our server straight away. The journals on your device stay until you delete them, remove the app, or clear your browser’s data.',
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
