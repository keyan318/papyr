import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';

import { fonts, ink as navy, sheet } from '@/lib/colors';
import { lookOf, titleSize } from '@/lib/covers';
import type { Dressed } from '@/lib/model';

type Props = {
  book: Dressed;
  width: number;
  /** A line at the foot of a plain cover. Covers with a picture keep clear of it. */
  note?: string;
  /** Lets the title be typed straight onto the cover. */
  onTitle?: (title: string) => void;
};

/** A closed book seen from the front. Every measure scales with `width`; `u` is a hundredth of it. */
export function BookCover({ book, width, note, onTitle }: Props) {
  const look = lookOf(book);
  const u = width / 100;
  const large = width >= 130;
  const art = look.printed ?? look.painting ?? (look.photo?.uri ? { uri: look.photo.uri } : undefined);
  const size = Math.max(titleSize(look.title) * u, art ? 8 : 13);

  const title = (color: string, centred = false, lines = 4) => {
    const style: TextStyle = { color, fontFamily: look.face.native, fontSize: size, lineHeight: size * 1.18, textAlign: centred ? 'center' : 'left' };
    if (!onTitle) {
      return (
        <Text style={style} numberOfLines={lines}>
          {look.title}
        </Text>
      );
    }
    return (
      <TextInput
        value={look.title}
        onChangeText={onTitle}
        placeholder="Name your journal"
        placeholderTextColor={color}
        selectionColor={color}
        accessibilityLabel="Journal name"
        multiline
        scrollEnabled={false}
        submitBehavior="blurAndSubmit"
        returnKeyType="done"
        maxLength={60}
        style={[style, styles.input, centred && styles.wide, !look.title && styles.faint]}
      />
    );
  };
  const byline = (color: string, centred = false) =>
    look.byline ? (
      <Text style={[styles.byline, { color, fontSize: Math.max(5.2 * u, 7), lineHeight: Math.max(7 * u, 10), textAlign: centred ? 'center' : 'left' }]} numberOfLines={2}>
        {look.byline}
      </Text>
    ) : null;

  return (
    <View style={{ width, height: width * 1.45 }}>
      <View style={[styles.pages, { right: -2 * u, top: 1.5 * u, bottom: -0.5 * u, borderTopRightRadius: 2 * u, borderBottomRightRadius: 2 * u }]} />
      <View style={[styles.board, { backgroundColor: look.cloth, borderTopRightRadius: 3 * u, borderBottomRightRadius: 3 * u }]}>
        {art && <Image source={art} contentFit="cover" transition={120} accessible={false} style={[styles.art, !look.printed && look.layout === 'band' ? { height: 94 * u } : styles.full]} />}
        {look.year && <Text style={[styles.year, { top: 8 * u, fontSize: 8 * u, lineHeight: 10 * u, letterSpacing: 2.4 * u, paddingLeft: 2.4 * u }]}>{look.year}</Text>}

        {!look.printed && art && look.layout === 'band' && (
          <View style={[styles.band, { backgroundColor: look.cloth, top: 94 * u, paddingLeft: 13 * u, paddingRight: 7 * u, paddingVertical: 5.5 * u }]}>
            {title(look.ink, false, 3)}
            {byline(look.ink)}
          </View>
        )}
        {!look.printed && art && look.layout === 'plate' && (
          <View style={[styles.plate, { top: 20 * u, left: 19 * u, right: 12 * u, padding: 2 * u }]}>
            <View style={[styles.plateRule, { gap: 4 * u, paddingVertical: 7 * u, paddingHorizontal: 4 * u }]}>
              {title(navy, true)}
              {byline(navy, true)}
            </View>
          </View>
        )}
        {!look.printed && art && look.layout === 'over' && (
          <LinearGradient colors={['rgba(10,14,32,0)', 'rgba(10,14,32,0.62)', 'rgba(10,14,32,0.86)']} locations={[0, 0.45, 1]} style={[styles.over, { paddingLeft: 13 * u, paddingRight: 7 * u, paddingBottom: 8 * u, paddingTop: 30 * u, gap: 3 * u }]}>
            {title('#FFFFFF')}
            {byline('#FFFFFF')}
          </LinearGradient>
        )}
        {!art && (
          <>
            {large && <View pointerEvents="none" style={[styles.frame, { borderColor: look.ink, left: 11 * u, right: 4.5 * u, top: 4.5 * u, bottom: 4.5 * u }]} />}
            <View style={[styles.plain, { paddingLeft: 17 * u, paddingRight: 10 * u, paddingVertical: 14 * u }]}>
              {title(look.ink, false, 5)}
              <View style={styles.foot}>
                {byline(look.ink)}
                {note && <Text style={[styles.note, { color: look.ink }]}>{note}</Text>}
              </View>
            </View>
          </>
        )}

        <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.14)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.12)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.22)', 'rgba(0,0,0,0.04)', 'rgba(0,0,0,0.3)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0)']}
          locations={[0, 0.5, 0.78, 0.86, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.hinge, { width: 8 * u, opacity: art ? 0.7 : 1 }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pages: { position: 'absolute', left: 4, backgroundColor: '#E9EDF2', borderWidth: StyleSheet.hairlineWidth, borderColor: '#B9C4DA' },
  board: { flex: 1, overflow: 'hidden', borderTopLeftRadius: 2, borderBottomLeftRadius: 2 },
  hinge: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  frame: { position: 'absolute', borderWidth: 1, opacity: 0.45, borderRadius: 2 },
  art: { position: 'absolute', left: 0, right: 0, top: 0 },
  full: { bottom: 0 },
  year: { position: 'absolute', left: 0, right: 0, textAlign: 'center', color: '#FFFFFF', fontFamily: fonts.sansMedium },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'space-between' },
  plate: { position: 'absolute', backgroundColor: sheet },
  plateRule: { borderWidth: 1, borderColor: navy, alignItems: 'center' },
  over: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  plain: { flex: 1, justifyContent: 'space-between' },
  foot: { gap: 4 },
  byline: { fontFamily: fonts.sansMedium },
  note: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 17, paddingRight: 24 },
  input: { padding: 0, textAlignVertical: 'top' },
  wide: { alignSelf: 'stretch' },
  faint: { opacity: 0.85 },
});
