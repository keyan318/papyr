import { router, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { JournalLoader } from '@/components/library/journal-loader';
import { OpenBook } from '@/components/library/open-book';
import { Body, Button, Subhead } from '@/components/library/ui';
import { useAccount } from '@/lib/account';
import { enter } from '@/lib/arrival';
import { cardOf } from '@/lib/card';
import { paper } from '@/lib/colors';
import { Alert } from '@/lib/device';
import { guideById, guideTitle } from '@/lib/guided';
import { discardDraft, draftAtRisk, isWritten, keepDraft, openGuided, useBook } from '@/lib/store';

const web = Platform.OS === 'web';

/** What a chat shows under the link: the journal's cover and what it's for. */
export const generateMetadata: GenerateMetadataFunction = async (request, params) => {
  const guide = guideById(String(params.id));
  const robots = { index: false, follow: false };
  if (!guide) return { title: 'Papyr', robots };
  const title = guideTitle(guide);
  const description = `${guide.about} Tap to start writing.`;
  const site = process.env.EXPO_PUBLIC_SITE_URL || (request ? new URL(request.url).origin : '');
  const picture = cardOf({ title, cloth: '', ink: '', guideId: guide.id }, site);
  return { title, description, robots, openGraph: { title, description, siteName: 'Papyr', type: 'website', url: `${site}/write/${guide.id}`, images: [picture] }, twitter: { card: 'summary_large_image', title, description, images: [picture.url] } };
};

/** To the front page, by a full load: the root layout decides once, on arrival, whether someone is only visiting. */
const home = () => (web ? window.location.assign('/') : router.replace('/'));

/** A guided journal someone was sent, open to be written in at once. It's only kept if they sign in. */
export default function WriteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount();
  const [bookId, setBookId] = useState<string | null>();
  const book = useBook(bookId ?? '');
  const draft = !!book?.draft;
  const written = isWritten(book);

  useEffect(() => {
    let wanted = true;
    openGuided(id).then((found) => wanted && setBookId(found));
    return () => {
      wanted = false;
    };
  }, [id]);

  // Someone signed in has nothing to do: their first words put it on their shelf.
  useEffect(() => {
    if (account && draft && written) keepDraft();
  }, [account, draft, written]);
  useEffect(() => {
    if (web && book && !draft) enter();
  }, [book, draft]);
  useEffect(() => {
    if (!web) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (draftAtRisk()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const drop = () => {
    discardDraft();
    home();
  };
  const close = () => {
    if (!draft) return router.replace('/');
    if (!written) return drop();
    Alert.alert('Leave without saving?', 'What you’ve written will be gone. To keep it, stay and sign in.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: drop },
    ]);
  };

  if (bookId) return <OpenBook id={bookId} onClose={close} />;
  return (
    <View style={styles.screen}>
      {bookId === null ? (
        <>
          <Subhead centered>There’s no journal at this link</Subhead>
          <Body centered>Ask the person who sent it to check the address.</Body>
          <Button label="Go to Papyr" onPress={home} />
        </>
      ) : (
        <JournalLoader progress={0} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: paper, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 } });
