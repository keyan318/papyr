import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { Body, Button, Heading, Subhead } from '@/components/library/ui';
import { useAccount } from '@/lib/account';
import { fonts, ink, paper, rule } from '@/lib/colors';
import { Alert, device } from '@/lib/device';
import { linkUrl, sendLink } from '@/lib/publish';
import { useBook, useReader } from '@/lib/store';
import { leaveTogether, readTogether, removeWriter, startTogether, type Writer } from '@/lib/together';

const web = Platform.OS === 'web';

/** Invites people to write in a journal, and shows who does. */
export default function TogetherScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const reader = useReader();
  const account = useAccount();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);
  const [found, setFound] = useState<{ invite: string; writers: Writer[] } | null>();
  const [problem, setProblem] = useState('');
  const { together } = book ?? {};

  const look = useCallback(() => {
    if (!together || !account) return;
    readTogether(id).then(
      (r) => {
        setFound(r);
        setProblem('');
      },
      (e: Error) => setProblem(e.message),
    );
  }, [id, together, account]);
  useEffect(look, [look]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const attempt = async (doing: string, failed: string, work: () => Promise<void>) => {
    setBusy(doing);
    try {
      await work();
    } catch (e) {
      Alert.alert(failed, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  };
  const start = () =>
    attempt('Getting it ready…', 'Could not start writing together', async () => {
      linkUrl('', 'w'); // Nothing goes online unless there's an address to send.
      await startTogether(id, reader.name.trim() || account?.name || '');
    });
  const invite = async () => {
    if (!found || !book) return;
    try {
      setCopied(await sendLink(found.invite, book.title, 'w'));
    } catch (e) {
      Alert.alert('Could not send the invitation', e instanceof Error ? e.message : String(e));
    }
  };
  const remove = (w: Writer) => {
    const name = w.name || 'this person';
    Alert.alert(
      `Remove ${name}?`,
      `They won’t be able to write in this journal or see anything new. They keep a copy of what’s written so far. The invitation changes too, so the old link stops working.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            attempt('Removing…', `Could not remove ${name}`, async () => {
              await removeWriter(id, w.seat);
              setCopied(false);
              look();
            }),
        },
      ],
    );
  };
  const stop = () =>
    Alert.alert(
      together?.mine ? 'Stop writing together?' : 'Leave this journal?',
      together?.mine
        ? `The journal goes offline and the invitation stops working. Everyone keeps a copy of what’s written so far and the photos and videos that have reached them, and yours stays on this ${device}.`
        : `You’ll keep a copy of what’s written so far on this ${device}, but you won’t see anything new. The others can go on writing in it.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: together?.mine ? 'Stop writing together' : 'Leave', style: 'destructive', onPress: () => attempt('Leaving…', together?.mine ? 'You’re still writing together' : 'You’re still in this journal', () => leaveTogether(id, together?.mine)) },
      ],
    );

  const own = found?.writers.some((w) => w.me && w.owner);
  const pictures = book?.pages.some((p) => p.media.length);

  return (
    <View style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button kind="quiet" label="Close" onPress={leave} />
      </View>
      {book ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.top}>
            <BookCover book={book} width={110} />
            <View style={styles.beside}>
              <Heading>Write together</Heading>
              <Body>{together ? 'Everyone here can write on every page, at the same time.' : 'Invite up to four people to write in this journal with you. You’ll see each other’s words as they’re written.'}</Body>
            </View>
          </View>

          {!account ? (
            <View style={styles.group}>
              <Body>You need an account to write with others.</Body>
              <Button label="Sign in" onPress={() => router.push('/sign-in')} />
            </View>
          ) : !together ? (
            <View style={styles.group}>
              <Subhead>Before you start</Subhead>
              <Body>The whole journal goes online, including what you’ve already written, and everyone you invite can read and change all of it. Nobody else can open your other journals.</Body>
              {pictures && <Body>Your photos and videos go too, as they come. Photos are sent as smaller copies. Videos over 50 MB stay on this {device}.</Body>}
              <Button label={busy || 'Start writing together'} disabled={!!busy} onPress={start} />
            </View>
          ) : (
            <>
              <View style={styles.group}>
                <Subhead>Invitation</Subhead>
                {found ? (
                  <>
                    <Text selectable style={styles.link}>
                      {linkUrl(found.invite, 'w')}
                    </Text>
                    <Body>Anyone who opens this link can join, so send it only to the people you want here.</Body>
                    <Button label={copied ? 'Copied. Paste it in a message' : web ? 'Copy invitation' : 'Send invitation'} onPress={invite} />
                  </>
                ) : problem ? (
                  <>
                    <Body>{problem}</Body>
                    <Button label="Try again" onPress={look} />
                  </>
                ) : (
                  <Body>{found === null ? 'This journal isn’t shared any more.' : 'Fetching the invitation…'}</Body>
                )}
              </View>
              {found && (
                <View style={styles.group}>
                  <Subhead>Who’s writing</Subhead>
                  {found.writers.map((w) => (
                    <View key={w.seat} style={styles.writer}>
                      <Text style={styles.name}>{w.name || 'Someone without a name'}</Text>
                      {own && !w.me ? <Button kind="danger" label="Remove" disabled={!!busy} onPress={() => remove(w)} /> : <Body>{[w.me && 'You', w.owner && 'Owner'].filter(Boolean).join(', ')}</Body>}
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.stop}>
                <Button kind="danger" label={busy || (together.mine ? 'Stop writing together' : 'Leave this journal')} disabled={!!busy} onPress={stop} />
              </View>
            </>
          )}
        </ScrollView>
      ) : (
        <View style={styles.content}>
          <Body>This journal is no longer on your shelf.</Body>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row', paddingBottom: 8 },
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  beside: { flex: 1, gap: 4 },
  group: { gap: 10 },
  link: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: ink },
  writer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: 1, borderColor: rule },
  name: { flexShrink: 1, fontFamily: fonts.sansBold, fontSize: 16, color: ink },
  stop: { alignItems: 'flex-start', marginLeft: -20 },
});
