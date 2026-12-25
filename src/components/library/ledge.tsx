import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ink } from '@/lib/colors';

/** The front edge of a shelf, with the shadow it throws on whatever is below. */
export function Ledge({ children, last }: { children?: ReactNode; /** Nothing is below it to be shaded. */ last?: boolean }) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.ledge, !children && styles.thin]}>
        <View style={styles.lip} />
        {children}
      </View>
      {!last && <LinearGradient pointerEvents="none" colors={['rgba(30,42,86,0.2)', 'rgba(30,42,86,0)']} style={styles.shadow} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 1 },
  ledge: { minHeight: 46, backgroundColor: ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 12 },
  thin: { minHeight: 14 },
  lip: { position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: '#44538A' },
  shadow: { height: 18 },
});
