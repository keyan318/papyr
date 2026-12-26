import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GuideRow } from '@/components/library/guide-row';
import { Body, Button, Heading } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { GUIDES, TOPICS } from '@/lib/guided';
import { TEMPLATES } from '@/lib/templates';
import { useWide } from '@/lib/wide';

/** Every guided journal, one ledge to a subject. */
export default function GuidedScreen() {
  const insets = useSafeAreaInsets();
  const { wide, room, beside, edge } = useWide();
  return (
    <View style={[styles.screen, { paddingTop: wide ? 0 : insets.top + 4 }]}>
      {!wide && (
        <View style={styles.bar}>
          <Button kind="quiet" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      )}
      <ScrollView contentContainerStyle={wide ? [styles.wide, { paddingHorizontal: edge - 20 }] : { paddingBottom: insets.bottom + 32 }}>
        <View style={styles.head}>
          <Heading>Journal templates</Heading>
          <Body>Set up for one purpose, with each new page ready to fill in.</Body>
        </View>
        <View style={[styles.templates, wide && styles.wideTemplates]}>
          <GuideRow last={wide} guides={TEMPLATES} />
        </View>
        <View style={styles.head}>
          <Heading>Guided journals</Heading>
          <Body>Pick one to see its questions before you start.</Body>
        </View>
        <View style={wide && styles.cards}>
          {TOPICS.map((topic) => (
            <View key={topic} style={wide && [styles.card, { flexBasis: beside ? (room - 14) / 2 : room }]}>
              <GuideRow last={wide} name={topic} guides={GUIDES.filter((g) => g.topic === topic)} />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { alignItems: 'flex-start' },
  wide: { paddingTop: 26, paddingBottom: 36, width: '100%', maxWidth: 1312, alignSelf: 'center' },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 14, marginHorizontal: 20 },
  card: { flexGrow: 1, flexShrink: 1, minWidth: 0, borderRadius: 24, overflow: 'hidden', backgroundColor: '#C6D4DF' },
  templates: { paddingBottom: 20 },
  wideTemplates: { marginHorizontal: 20, marginBottom: 28, paddingBottom: 0, borderRadius: 24, overflow: 'hidden', backgroundColor: '#C6D4DF' },
  head: { paddingHorizontal: 20, paddingBottom: 8, gap: 4 },
});
