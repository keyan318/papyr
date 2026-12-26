import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BookCover } from '@/components/library/book-cover';
import { Ledge } from '@/components/library/ledge';
import { fonts, ink, sheet } from '@/lib/colors';
import { creditOf, guideTitle, type Guide } from '@/lib/guided';

/** Guided journals faced out along one ledge, with the subject's name card if there is one. */
export function GuideRow({ guides, name, last }: { guides: Guide[]; name?: string; /** On a card of its own. */ last?: boolean }) {
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {guides.map((g) => {
          const title = guideTitle(g);
          const credit = creditOf(g);
          return (
            <Pressable key={g.id} onPress={() => router.push({ pathname: '/guided/[id]', params: { id: g.id } })} accessibilityRole="button" accessibilityLabel={credit ? `${title}. ${credit}` : title} style={({ pressed }) => pressed && styles.pressed}>
              <BookCover book={{ title, cloth: '', ink: '', guideId: g.id }} width={136} />
            </Pressable>
          );
        })}
      </ScrollView>
      <Ledge last={last}>
        {name && (
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.name}>
              {name}
            </Text>
          </View>
        )}
      </Ledge>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20, paddingTop: 16, gap: 18, alignItems: 'flex-end' },
  pressed: { opacity: 0.85 },
  card: { backgroundColor: sheet, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 2 },
  name: { fontFamily: fonts.serifDisplay, fontSize: 16, lineHeight: 22, color: ink },
});
