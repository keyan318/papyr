import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverDesigner } from '@/components/library/cover-designer';
import { Body, Button } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { Alert } from '@/lib/device';
import type { Dressed } from '@/lib/model';
import { redesignBook, useBook } from '@/lib/store';
import { shareLook } from '@/lib/together';

/** Changes the cover of a book that already exists. */
export default function CoverScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Dressed | null>(null);
  const [busy, setBusy] = useState(false);
  const look = draft ?? book;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const save = async () => {
    setBusy(true);
    try {
      if (draft) {
        await redesignBook(id, draft);
        shareLook(id);
      }
      leave();
    } catch (e) {
      setBusy(false);
      Alert.alert('Could not save the cover', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button kind="quiet" label="Cancel" onPress={leave} />
        <Button label="Save cover" disabled={busy || !look} onPress={save} />
      </View>
      {look ? (
        // Only the design is edited here, so the book's pages can't be put back to an older state.
        <CoverDesigner look={look} onChange={({ title, cloth, ink, guideId, cover }) => setDraft({ title, cloth, ink, guideId, cover })} />
      ) : (
        <View style={styles.missing}>
          <Body>This journal is no longer on your shelf.</Body>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20, paddingBottom: 8 },
  missing: { padding: 20 },
});
