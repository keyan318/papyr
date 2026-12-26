import { router, useLocalSearchParams } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, Button, Field, Heading, Subhead } from '@/components/library/ui';
import { useAccount } from '@/lib/account';
import { enter, useVisitor } from '@/lib/arrival';
import { paper } from '@/lib/colors';
import { Alert } from '@/lib/device';
import { updateReader, useBooksLoaded, useReader } from '@/lib/store';
import { holdInvite, joinTogether, readInvite } from '@/lib/together';

/** What a chat shows under the link. It doesn't say which journal, or whose. */
export const generateMetadata: GenerateMetadataFunction = async () => ({ title: 'Write together in Papyr', description: 'Someone has invited you to write in their journal with them.', robots: { index: false, follow: false } });

const web = Platform.OS === 'web';

/** An invitation to write in someone's journal. */
export default function InviteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const reader = useReader();
  const loaded = useBooksLoaded();
  const visitor = useVisitor();
  const [found, setFound] = useState<{ title: string; from: string } | null>();
  const [failed, setFailed] = useState(false);
  const [typed, setName] = useState<string>();
  const [busy, setBusy] = useState(false);
  const name = typed ?? (reader.name || account?.name || '');

  useEffect(() => {
    if (failed) return;
    let wanted = true;
    readInvite(id).then(
      (r) => wanted && setFound(r),
      () => wanted && setFailed(true),
    );
    return () => {
      wanted = false;
    };
  }, [id, failed]);

  const signIn = () => {
    holdInvite(id);
    router.push('/sign-in');
  };
  const join = async () => {
    setBusy(true);
    try {
      const book = await joinTogether(id, name.trim());
      holdInvite(null);
      if (!reader.name) updateReader({ name: name.trim() });
      if (web) enter();
      router.replace({ pathname: '/book/[id]', params: { id: book } });
    } catch (e) {
      Alert.alert('You haven’t joined yet', e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const phone = web && (visitor === 'android' || visitor === 'iphone' || visitor === 'chat');

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <StatusBar style="dark" />
      {failed ? (
        <View style={styles.note}>
          <Subhead centered>The invitation didn’t open</Subhead>
          <Body centered>Check your internet and try again.</Body>
          <Button label="Try again" onPress={() => setFailed(false)} />
        </View>
      ) : found === null ? (
        <View style={styles.note}>
          <Subhead centered>This invitation doesn’t work any more</Subhead>
          <Body centered>Ask the person who sent it for a new one.</Body>
        </View>
      ) : !found || !loaded ? (
        <View style={styles.note}>
          <Body centered>Opening the invitation…</Body>
        </View>
      ) : (
        <View style={styles.card}>
          <Heading>{found.title}</Heading>
          <Body>{found.from ? `${found.from} invites you to write in this journal together.` : 'You’re invited to write in this journal together.'} You’ll see each other’s words as they’re written.</Body>
          {account ? (
            <>
              <Subhead>Your name</Subhead>
              <Field value={name} onChangeText={setName} placeholder="What the others will see" accessibilityLabel="Your name" autoCapitalize="words" autoComplete="name" returnKeyType="done" maxLength={40} />
              <Button label={busy ? 'Joining…' : 'Join the journal'} disabled={busy || !name.trim()} onPress={join} />
            </>
          ) : (
            <Button label="Sign in to join" onPress={signIn} />
          )}
          {phone && <Button kind="quiet" label="Open in the Papyr app" onPress={() => Linking.openURL(`papyr://w/${id}`)} />}
          <Button kind="quiet" label="How Papyr keeps it private" onPress={() => router.push('/privacy')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper, paddingHorizontal: 24 },
  note: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  card: { flex: 1, justifyContent: 'center', gap: 14, width: '100%', maxWidth: 420, alignSelf: 'center' },
});
