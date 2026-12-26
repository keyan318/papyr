import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { Body, Button, Heading, Subhead } from '@/components/library/ui';
import { fonts, ink, muted, paper, rule } from '@/lib/colors';
import { GUIDE_ART } from '@/lib/covers';
import { Alert } from '@/lib/device';
import { guideById, guideTitle, questionCount } from '@/lib/guided';
import { linkUrl, sendLink } from '@/lib/publish';
import { templateById } from '@/lib/templates';
import { createGuidedBook, useBooks } from '@/lib/store';
import { useWide } from '@/lib/wide';

/** A look inside a guided journal before starting it. */
export default function GuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { wide } = useWide();
  const guide = guideById(id);
  const template = templateById(id);
  const started = useBooks().find((b) => b.guideId === id);

  const [copied, setCopied] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/guided'));
  const open = (bookId: string) => router.replace({ pathname: '/book/[id]', params: { id: bookId } });
  const start = () => {
    const bookId = createGuidedBook(id);
    if (bookId) open(bookId);
  };

  const send = async () => {
    if (!guide) return;
    try {
      const sent = await sendLink(id, guideTitle(guide), 'write');
      setCopied(sent);
      if (!sent) Alert.alert('Copy this link', linkUrl(id, 'write'));
    } catch (e) {
      Alert.alert('Could not share the link', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: wide ? 14 : insets.top + 4 }]}>
      <View style={styles.bar}>
        <Button kind="quiet" label="Back" onPress={leave} />
        {guide && <Button label={started ? 'Start a new copy' : 'Start this journal'} onPress={start} />}
      </View>
      {guide ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}>
          <View style={styles.cover}>
            <BookCover book={{ title: guideTitle(guide), cloth: '', ink: '', guideId: guide.id }} width={200} />
          </View>
          <View style={styles.about}>
            <Heading>{guideTitle(guide)}</Heading>
            <Body>{guide.about}</Body>
            <Body>{`${template ? '' : `${questionCount(guide)} questions. `}It will stand on your ${guide.topic} shelf.`}</Body>
            <View style={styles.more}>
              {started && <Button kind="quiet" label="Open the one you started" onPress={() => open(started.id)} />}
              <Button kind="quiet" label={Platform.OS !== 'web' ? 'Send to someone' : copied ? 'Copied. Paste it in a message' : 'Copy a link for someone else'} onPress={send} />
            </View>
          </View>
          {template && (
            <View style={styles.section}>
              <Subhead>What’s inside</Subhead>
              {template.inside.map((line) => (
                <Text key={line} style={styles.question}>
                  {line}
                </Text>
              ))}
            </View>
          )}
          {guide.sections.map((s) => (
            <View key={s.title} style={styles.section}>
              <Subhead>{s.title}</Subhead>
              {s.pages.flat().map((q) => (
                <Text key={q} style={styles.question}>
                  {q}
                </Text>
              ))}
              {s.pages.flat().length === 0 && <Body>An open page for anything else.</Body>}
            </View>
          ))}
          <Text style={styles.source}>
            {guide.source}
            {guide.original || template ? '' : ` Papyr wrote the questions. ${guide.author} hasn’t written or endorsed this journal.`}
            {GUIDE_ART[guide.id].portrait ? ` ${GUIDE_ART[guide.id].portrait}.` : ''}
          </Text>
        </ScrollView>
      ) : (
        <View style={styles.content}>
          <Body>This journal isn’t available.</Body>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20, paddingBottom: 8 },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  cover: { alignItems: 'center' },
  about: { gap: 10 },
  more: { alignItems: 'flex-start', marginLeft: -20 },
  section: { gap: 4 },
  question: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: ink, paddingVertical: 10, borderBottomWidth: 1, borderColor: rule },
  source: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: muted },
});
