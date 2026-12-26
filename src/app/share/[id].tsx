import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { Body, Button, Field, Heading, Subhead } from '@/components/library/ui';
import { useAccount } from '@/lib/account';
import { fonts, ink, muted, paper, rule } from '@/lib/colors';
import { Alert, device } from '@/lib/device';
import { makeEdition, previewEdition } from '@/lib/edition';
import { isBlank, type Page } from '@/lib/model';
import { pickSong } from '@/lib/pick-song';
import { plainText, written } from '@/lib/print';
import { linkUrl, publishBook, sendLink, unpublishBook } from '@/lib/publish';
import { shareBook } from '@/lib/share';
import { calendarCounts } from '@/lib/trackers';
import { finishBook, setSong, useBook, useReader } from '@/lib/store';

/** The start of what's on a page, so it's clear what would be shared. */
function glimpse(p: Page) {
  const text = written(p.doc).map(plainText).filter(Boolean).join(' ');
  const pictures = p.media.length ? (p.media.length === 1 ? '1 picture' : `${p.media.length} pictures`) : '';
  return [text.length > 90 ? `${text.slice(0, 90).trimEnd()}…` : text, pictures].filter(Boolean).join(' · ');
}

/** Finishes a book and sends a copy of it, or of chosen pages, to other people. */
export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const reader = useReader();
  const insets = useSafeAreaInsets();
  const [kept, setKept] = useState<string[]>([]);
  const [author, setAuthor] = useState(book?.cover?.byline || reader.name);
  const [busy, setBusy] = useState('');
  const [copied, setCopied] = useState(false);
  const account = useAccount();

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const pages = (book?.pages ?? []).map((page, i) => ({ page, number: i + 1 })).filter(({ page }) => !isBlank(page) || calendarCounts(page, book?.pages ?? []));
  const chosen = pages.filter(({ page }) => !kept.includes(page.id));
  const toggle = (pageId: string) => setKept((k) => (k.includes(pageId) ? k.filter((x) => x !== pageId) : [...k, pageId]));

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
  const share = () => {
    if (!book) return;
    if (!account) return router.push('/sign-in');
    attempt('Preparing…', 'Could not share the journal', async () => {
      const link = await publishBook(book, chosen.map(({ page }) => page), author.trim(), (done, total) => setBusy(`Sending ${done + 1} of ${total}…`));
      setCopied(await sendLink(link, book.title));
    });
  };
  const sharePdf = () => book && attempt('Preparing…', 'Could not make the PDF', () => shareBook(book, chosen.map(({ page }) => page), author.trim()));
  const stop = () =>
    Alert.alert('Stop sharing this journal?', `The link will stop working for everyone who has it. Your journal stays on this ${device}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop sharing', style: 'destructive', onPress: () => book?.link && attempt('Taking it down…', 'The link is still up', () => unpublishBook(book.id, book.link!)) },
    ]);

  const chooseSong = () =>
    attempt('Adding music…', 'Could not add the music', async () => {
      const picked = await pickSong();
      if (picked) await setSong(id, picked);
    });

  const tryIt = () => {
    if (!book) return;
    previewEdition(id, makeEdition(book, chosen.map(({ page }) => page), author.trim()));
    router.push({ pathname: '/read/[id]', params: { id: 'preview' } });
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button kind="quiet" label="Close" onPress={leave} />
        <Button label={busy || (!account ? 'Sign in to share' : book?.link ? 'Update and share' : 'Share link')} disabled={!!busy || chosen.length === 0} onPress={share} />
      </View>
      {book ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.top}>
            <BookCover book={book} width={110} />
            <View style={styles.beside}>
              <Heading>Share</Heading>
              <Body>Friends open the link and read it as a book, with no app needed. Only the pages you tick are shared, and anyone with the link can read them.</Body>
            </View>
          </View>

          {book.link && (
            <View style={styles.group}>
              <Subhead>Its link</Subhead>
              <Text selectable style={styles.link}>
                {linkUrl(book.link)}
              </Text>
              <Body>Friends see the copy you last shared. Share it again to bring in what you’ve written since.</Body>
              <View style={styles.stop}>
                {Platform.OS === 'web' && <Button kind="quiet" label={copied ? 'Copied. Paste it in a message' : 'Copy link'} onPress={async () => setCopied(await sendLink(book.link!, book.title))} />}
                <Button kind="danger" label="Stop sharing" disabled={!!busy} onPress={stop} />
              </View>
            </View>
          )}

          <View style={styles.group}>
            <Button label="See it as a friend will" disabled={chosen.length === 0} onPress={tryIt} />
            <Button kind="quiet" label="Make a PDF instead" disabled={!!busy || chosen.length === 0} onPress={sharePdf} />
          </View>

          <View style={styles.group}>
            <Subhead>Music</Subhead>
            {book.song ? (
              <>
                <Text style={styles.name} numberOfLines={2}>
                  {book.song.name}
                </Text>
                <Body>
                  {book.song.uri ? 'It starts when your friend opens the journal, and they can pause it.' : `The song file isn’t on this ${device}. A link that already has it keeps it.`}
                  {book.link ? ' Update the link to send any change.' : ''}
                </Body>
              </>
            ) : (
              <Body>{`Add a song from your ${device}, and it plays while your friend reads. MP3, M4A, AAC or WAV, up to 20 MB.`}</Body>
            )}
            <View style={styles.song}>
              <Button kind="quiet" label={book.song ? 'Change song' : 'Add a song'} disabled={!!busy} onPress={chooseSong} />
              {book.song && <Button kind="danger" label="Remove" disabled={!!busy} onPress={() => attempt('Removing…', 'Could not remove the music', () => setSong(id))} />}
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.about}>
              <Text style={styles.name}>I’ve finished this journal</Text>
              <Body>{book.finishedAt ? `Finished ${new Date(book.finishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. You can still write in it.` : 'Prints the date you finished inside the copy.'}</Body>
            </View>
            <Switch value={!!book.finishedAt} onValueChange={(done) => finishBook(id, done)} accessibilityLabel="I’ve finished this journal" trackColor={{ true: '#2F49A6', false: '#8D9AB5' }} thumbColor="#FFFFFF" />
          </View>

          <View style={styles.group}>
            <Subhead>Written by</Subhead>
            <Field value={author} onChangeText={setAuthor} placeholder="Your name, or leave it off" accessibilityLabel="Written by" autoCapitalize="words" returnKeyType="done" maxLength={40} />
          </View>

          <View style={styles.group}>
            <View style={styles.pagesHead}>
              <Subhead>Pages</Subhead>
              {pages.length > 1 && <Button kind="quiet" label={chosen.length ? 'Untick all' : 'Tick all'} onPress={() => setKept(chosen.length ? pages.map(({ page }) => page.id) : [])} />}
            </View>
            <Body>{pages.length ? 'Untick anything you want to keep to yourself.' : 'Nothing is written yet. Come back once there’s a page to share.'}</Body>
            {pages.map(({ page, number }) => {
              const on = !kept.includes(page.id);
              const title = page.title || `Page ${number}`;
              return (
                <Pressable key={page.id} onPress={() => toggle(page.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${title}, page ${number}`} style={styles.page}>
                  <Text style={styles.number}>{number}</Text>
                  <View style={styles.about}>
                    <Text style={styles.name} numberOfLines={1}>
                      {title}
                    </Text>
                    <Text style={styles.glimpse} numberOfLines={2}>
                      {glimpse(page)}
                    </Text>
                  </View>
                  <View style={[styles.box, on && styles.boxOn]}>{on && <Text style={styles.tick}>✓</Text>}</View>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.content}>
          <Body>This journal is no longer on your shelf.</Body>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20, paddingBottom: 8 },
  content: { paddingHorizontal: 20, paddingTop: 8, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  top: { flexDirection: 'row', gap: 20, alignItems: 'center' },
  beside: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  group: { gap: 8 },
  link: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: ink },
  stop: { alignItems: 'flex-start', marginLeft: -20 },
  song: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -20 },
  pagesHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginRight: -20 },
  page: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderColor: rule },
  number: { width: 24, fontFamily: fonts.serifDisplay, fontSize: 16, color: muted, textAlign: 'right' },
  about: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.sansBold, fontSize: 16, color: ink },
  glimpse: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 19, color: muted },
  box: { width: 26, height: 26, borderRadius: 4, borderWidth: 2, borderColor: ink, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: ink },
  tick: { color: '#fff', fontSize: 15, lineHeight: 20, fontWeight: '700' },
});
