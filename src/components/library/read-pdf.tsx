import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Subhead } from '@/components/library/ui';
import { fonts, ink, muted } from '@/lib/colors';
import { Alert, device } from '@/lib/device';
import type { Reading } from '@/lib/model';
import { forget, pdfTitle, readPdf } from '@/lib/reading';

const SHOWN = 3;

/** Opens a PDF as a book, and lists the last few with the page they were left at. */
export function ReadPdf({ reading = [] }: { reading?: Reading[] }) {
  const last = reading.slice(0, SHOWN);
  const ask = (r: Reading) =>
    Alert.alert('Remove from this list?', `Papyr will forget your page in “${pdfTitle(r.name)}”. The file stays on your ${device}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => forget(r) },
    ]);
  return (
    <View style={styles.all}>
      <View style={styles.top}>
        <View style={styles.words}>
          <Subhead>Read a PDF like a book</Subhead>
        </View>
        <Button label="Open a PDF" onPress={() => readPdf()} />
      </View>
      {last.length > 0 && (
        <View>
          {last.map((r) => (
            <Pressable
              key={`${r.name}-${r.size}`}
              onPress={() => readPdf(r)}
              onLongPress={() => ask(r)}
              accessibilityRole="button"
              accessibilityHint="Hold to remove from this list"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text numberOfLines={1} style={styles.name}>
                {pdfTitle(r.name)}
              </Text>
              <Text style={styles.page}>{`Page ${r.page} of ${r.pages}`}</Text>
            </Pressable>
          ))}
          {last.some((r) => !r.uri) && <Text style={styles.note}>Choose the same file again and it opens at your page.</Text>}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  words: { flex: 1, minWidth: 0 },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 16 },
  name: { flex: 1, fontFamily: fonts.sansBold, fontSize: 16, color: ink },
  page: { fontFamily: fonts.sans, fontSize: 14, color: muted },
  note: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: muted },
  pressed: { opacity: 0.6 },
});
