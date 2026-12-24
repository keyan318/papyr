import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GuideRow } from '@/components/library/guide-row';
import { Body, Button, Heading } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { GUIDES, TOPICS } from '@/lib/guided';

/** Every guided journal, one ledge to a subject. */
export default function GuidedScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 4 }]}>
      <View style={styles.bar}>
        <Button kind="quiet" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View style={styles.head}>
          <Heading>Guided journals</Heading>
          <Body>Pick one to see its questions before you start.</Body>
        </View>
        {TOPICS.map((topic) => (
          <GuideRow key={topic} name={topic} guides={GUIDES.filter((g) => g.topic === topic)} />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { alignItems: 'flex-start' },
  head: { paddingHorizontal: 20, paddingBottom: 8, gap: 4 },
});
