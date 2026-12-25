import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookCover } from '@/components/library/book-cover';
import { Body, Chip, Field, Subhead } from '@/components/library/ui';
import { fonts, ink, muted } from '@/lib/colors';
import { FACES, GUIDE_ART, LAYOUTS, PAINTINGS, PLAIN } from '@/lib/covers';
import { Alert } from '@/lib/device';
import { useWide } from '@/lib/wide';
import type { Cover, Dressed } from '@/lib/model';
import { COVERS } from '@/lib/store';

const NAMES = ['Cobalt', 'Pine', 'Plum', 'Gold', 'Pink', 'Sky'];

type Props = { look: Dressed; onChange: (look: Dressed) => void; children?: ReactNode };

/** Dresses a book: its name, picture, layout, colour, lettering and author. The cover stays in view above the choices. */
export function CoverDesigner({ look, onChange, children }: Props) {
  const insets = useSafeAreaInsets();
  // Kept so that trying another cover doesn't lose the photo.
  const [photo, setPhoto] = useState(look.cover?.photo);
  const guide = look.guideId ? GUIDE_ART[look.guideId] : undefined;
  const original = !!guide && !look.cover;
  const cover = look.cover ?? PLAIN;
  const painting = PAINTINGS.find((p) => p.id === cover.art);
  const { wide } = useWide();
  const { width, height } = useWindowDimensions();
  // Beside the choices, the cover is as large as its half of the window allows.
  const size = wide ? Math.round(Math.min(340, width * 0.27, Math.max(200, (height - 200) / 1.45))) : 160;
  const pictured = !!painting || !!cover.photo;

  const set = (change: Partial<Cover>) => onChange({ ...look, cover: { ...cover, ...change } });
  const wear = (p: (typeof PAINTINGS)[number]) => onChange({ ...look, cloth: p.cloth, ink: p.ink, cover: { ...cover, art: p.id, photo: undefined } });

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [20, 29], quality: 1 });
    if (res.canceled) return;
    const a = res.assets[0];
    const picked = { id: '', kind: 'photo' as const, uri: a.uri, width: a.width, height: a.height };
    setPhoto(picked);
    set({ art: undefined, photo: picked });
  };
  const usePhoto = () => {
    if (photo && !cover.photo) set({ art: undefined, photo });
    else pickPhoto().catch((e) => Alert.alert('Could not use that photo', e instanceof Error ? e.message : String(e)));
  };

  const swatches = [...(painting ? [{ cloth: painting.cloth, ink: painting.ink, name: 'Matched to the painting' }] : []), ...COVERS.map((c, i) => ({ ...c, name: NAMES[i] }))];

  return (
    <View style={[styles.all, wide && styles.split]}>
      <View style={[styles.stand, wide && styles.beside]}>
        <BookCover book={look} width={size} onTitle={original ? undefined : (title) => onChange({ ...look, title })} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={wide && styles.card} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.group}>
          <View style={styles.inset}>
            <Subhead>Picture</Subhead>
          </View>
          <ScrollView horizontal={!wide} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.pictures, wide && styles.wrap]}>
            {guide && <Option label="Original" on={original} onPress={() => onChange({ ...look, cover: undefined })} image={guide.image} />}
            <Option label={cover.photo ? 'Change photo' : 'Your photo'} on={!original && !!cover.photo} onPress={usePhoto} image={photo && { uri: photo.uri }} />
            {PAINTINGS.map((p) => (
              <Option key={p.id} label={p.title} name={`${p.title}, ${p.artist}`} on={p === painting} onPress={() => wear(p)} image={p.image} />
            ))}
            <Option label="Plain cloth" on={!original && !pictured} onPress={() => set({ art: undefined, photo: undefined })} colour={look.cloth} />
          </ScrollView>
          {painting && (
            <View style={styles.inset}>
              <Body>{`${painting.title}, ${painting.artist}, ${painting.year}. The Met, public domain.`}</Body>
            </View>
          )}
        </View>

        {!original && (
          <View style={styles.controls}>
            {pictured && (
              <View style={styles.group}>
                <Subhead>Layout</Subhead>
                <View style={styles.chips}>
                  {LAYOUTS.map((l) => (
                    <Chip key={l.id} label={l.label} on={l.id === cover.layout} onPress={() => set({ layout: l.id })} />
                  ))}
                </View>
              </View>
            )}
            <View style={styles.group}>
              <Subhead>{pictured && cover.layout !== 'band' ? 'Spine colour' : 'Colour'}</Subhead>
              <View style={styles.cloths}>
                {swatches.map((x) => {
                  const on = x.cloth === look.cloth;
                  return (
                    <Pressable key={x.name} onPress={() => onChange({ ...look, cloth: x.cloth, ink: x.ink, cover })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={x.name} style={[styles.ring, on && styles.ringOn]}>
                      <View style={[styles.cloth, { backgroundColor: x.cloth }]} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.group}>
              <Subhead>Lettering</Subhead>
              <View style={styles.chips}>
                {FACES.map((f) => (
                  <Chip key={f.id} label={f.label} font={f.native} on={f.id === cover.face} onPress={() => set({ face: f.id })} />
                ))}
              </View>
            </View>
            <View style={styles.group}>
              <Subhead>Author</Subhead>
              <Field value={cover.byline} onChangeText={(byline) => set({ byline })} placeholder="Your name, or leave it off" accessibilityLabel="Author" autoCapitalize="words" returnKeyType="done" maxLength={40} />
            </View>
          </View>
        )}
        {children}
      </ScrollView>
    </View>
  );
}

type OptionProps = { label: string; name?: string; on: boolean; onPress: () => void; image?: number | { uri: string }; colour?: string };

function Option({ label, name, on, onPress, image, colour }: OptionProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={name ?? label} style={styles.option}>
      <View style={[styles.ring, on && styles.ringOn]}>
        <View style={[styles.picture, { backgroundColor: colour ?? '#DCE4EC' }]}>
          {image ? <Image source={image} contentFit="cover" accessible={false} style={StyleSheet.absoluteFill} /> : !colour && <Text style={styles.plus}>+</Text>}
        </View>
      </View>
      <Text style={[styles.label, on && styles.labelOn]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stand: { alignItems: 'center', paddingTop: 4, paddingBottom: 16 },
  all: { flex: 1, minHeight: 0 },
  split: { flexDirection: 'row', width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 24, paddingBottom: 24, gap: 24 },
  beside: { flex: 1, minWidth: 0, justifyContent: 'center', paddingBottom: 40 },
  card: { width: '60%', flexGrow: 0, flexShrink: 0, borderRadius: 24, backgroundColor: '#FBFCFC', paddingTop: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  content: { gap: 28, paddingTop: 12 },
  group: { alignSelf: 'stretch', gap: 10 },
  inset: { paddingHorizontal: 20 },
  controls: { alignSelf: 'stretch', paddingHorizontal: 20, gap: 28 },
  pictures: { paddingHorizontal: 14, gap: 4 },
  option: { width: 92, gap: 4 },
  picture: { height: 116, borderRadius: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  plus: { fontFamily: fonts.sans, fontSize: 32, lineHeight: 38, color: ink },
  label: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 17, color: muted, paddingHorizontal: 6 },
  labelOn: { fontFamily: fonts.sansBold, color: ink },
  cloths: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginLeft: -6 },
  ring: { padding: 4, borderRadius: 7, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: ink },
  cloth: { width: 36, height: 48, borderRadius: 3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
