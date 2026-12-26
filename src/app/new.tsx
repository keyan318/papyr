import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoverDesigner } from '@/components/library/cover-designer';
import { Button, Chip, Subhead } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { PAINTINGS, PLAIN } from '@/lib/covers';
import { Alert } from '@/lib/device';
import type { Dressed } from '@/lib/model';
import { createBook, useBooks, useReader, useShelves } from '@/lib/store';

export default function NewBookScreen() {
  const { place } = useLocalSearchParams<{ place?: string }>();
  const shelves = useShelves();
  const reader = useReader();
  const made = useBooks().length;
  const insets = useSafeAreaInsets();
  // Each new book starts out in a different painting.
  const [look, setLook] = useState<Dressed>(() => {
    const { id, cloth, ink } = PAINTINGS[made % PAINTINGS.length];
    return { title: '', cloth, ink, cover: { ...PLAIN, art: id, byline: reader.name } };
  });
  const [shelfId, setShelfId] = useState<string>();
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      router.replace({ pathname: '/book/[id]', params: { id: await createBook(look, shelfId, place) } });
    } catch (e) {
      setBusy(false);
      Alert.alert('Could not make the journal', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <Button kind="quiet" label="Cancel" onPress={() => router.back()} />
        <Button label="Create journal" disabled={busy} onPress={create} />
      </View>
      <CoverDesigner look={look} onChange={setLook}>
        {shelves.length > 0 && (
          <View style={styles.group}>
            <Subhead>Shelf</Subhead>
            <View style={styles.chips}>
              <Chip label="None yet" on={!shelfId} onPress={() => setShelfId(undefined)} />
              {shelves.map((s) => (
                <Chip key={s.id} label={s.name} on={s.id === shelfId} onPress={() => setShelfId(s.id)} />
              ))}
            </View>
          </View>
        )}
        {!place && <Button kind="quiet" label="Or start from a template or guided journal" onPress={() => router.replace('/guided')} />}
      </CoverDesigner>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20, paddingBottom: 8 },
  group: { alignSelf: 'stretch', paddingHorizontal: 20, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
