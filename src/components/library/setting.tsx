import type { ReactNode } from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';

import { Body } from '@/components/library/ui';
import { fonts, ink, rule } from '@/lib/colors';

/** One line of the profile or the settings: what it is, a word about it, and its control. */
export function Setting({ name, about, children, first }: { name: string; about: string; children: ReactNode; /** Needs no line above it. */ first?: boolean }) {
  return (
    <View style={[styles.setting, first && { borderColor: 'transparent' }]}>
      <View style={styles.text}>
        <Text style={styles.name}>{name}</Text>
        <Body>{about}</Body>
      </View>
      {children}
    </View>
  );
}

/** Browsers colour the knob of a switch that's on themselves, unless told otherwise. */
const KNOB = Platform.select({ web: { activeThumbColor: '#FFFFFF' } as object });

export const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) => (
  <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: '#2F49A6', false: '#8D9AB5' }} thumbColor="#FFFFFF" {...KNOB} />
);

const styles = StyleSheet.create({
  setting: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 12, borderTopWidth: 1, borderColor: rule },
  text: { flex: 1 },
  name: { fontFamily: fonts.sansBold, fontSize: 16, color: ink },
});
