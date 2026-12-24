import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { fonts, ink, sheet } from '@/lib/colors';
import { PLACES, type Place } from '@/lib/places';

/** Stills of the scenery, photographed by scripts/places/build.py. */
export const PICTURES: Record<string, number> = {
  beach: require('@/assets/places/beach.jpg'),
  waterfall: require('@/assets/places/waterfall.jpg'),
  castle: require('@/assets/places/castle.jpg'),
  rome: require('@/assets/places/rome.jpg'),
  cabin: require('@/assets/places/cabin.jpg'),
  garden: require('@/assets/places/garden.jpg'),
};

/** A picture of a place over its name. Without a place it's the plain desk. */
export function PlaceCard({ place, width, on, onPress }: { place?: Place; width: number; on?: boolean; onPress: () => void }) {
  const name = place?.name ?? 'A plain desk';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={name} accessibilityHint={place?.line} accessibilityState={{ selected: on }} style={({ pressed }) => [{ width }, pressed && styles.pressed]}>
      <View style={[styles.frame, on && styles.on]}>
        <View style={[styles.picture, { height: width * 1.1 }]}>
          {place ? <Image source={PICTURES[place.id]} contentFit="cover" contentPosition="top" style={StyleSheet.absoluteFill} /> : <View style={styles.page} />}
        </View>
      </View>
      <Text style={styles.name}>{name}</Text>
    </Pressable>
  );
}

export function PlaceRow() {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {PLACES.map((p) => (
        <PlaceCard key={p.id} place={p} width={164} onPress={() => router.push({ pathname: '/places/[id]', params: { id: p.id } })} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 17, paddingTop: 12, gap: 8 },
  pressed: { opacity: 0.85 },
  // The ring is always there, so choosing a place doesn't shift the picture.
  frame: { padding: 3, borderWidth: 2.5, borderColor: 'transparent', borderRadius: 14 },
  on: { borderColor: ink },
  picture: { borderRadius: 9, overflow: 'hidden', backgroundColor: '#BFCEDA', alignItems: 'center', justifyContent: 'center' },
  page: { width: '46%', height: '62%', backgroundColor: sheet, borderTopRightRadius: 5, borderBottomRightRadius: 5, borderLeftWidth: 5, borderColor: ink },
  name: { fontFamily: fonts.sansBold, fontSize: 15, lineHeight: 21, color: ink, paddingHorizontal: 6, paddingTop: 3 },
});
