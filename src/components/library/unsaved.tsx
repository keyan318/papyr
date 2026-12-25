import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts } from '@/lib/colors';
import { useUnsaved } from '@/lib/store';

/** Says so when the browser won't keep what's written, before someone writes any more. */
export function Unsaved() {
  const insets = useSafeAreaInsets();
  if (!useUnsaved()) return null;
  return (
    <View accessibilityRole="alert" style={[styles.bar, { paddingTop: insets.top + 10 }]}>
      <Text style={styles.text}>This browser isn’t saving your journals. It may be out of space, or in a private window. Copy anything new somewhere safe before you close Papyr.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20000, backgroundColor: '#7E2A4B', paddingHorizontal: 20, paddingBottom: 12 },
  text: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: '#fff', textAlign: 'center' },
});
