import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput } from 'react-native';

import { fonts, ink, muted, sheet } from '@/lib/colors';

type ButtonProps = { label: string; onPress: () => void; kind?: 'solid' | 'quiet' | 'danger'; disabled?: boolean };

export function Button({ label, onPress, kind = 'solid', disabled }: ButtonProps) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [styles.button, kind === 'solid' && styles.solid, (pressed || disabled) && { opacity: disabled ? 0.4 : 0.75 }]}>
      <Text style={[styles.label, kind === 'solid' && { color: '#fff' }, kind === 'danger' && { color: '#9B1C31' }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, font }: { label: string; on?: boolean; onPress: () => void; font?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, font && { fontFamily: font }, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: ComponentProps<typeof TextInput>) {
  return <TextInput placeholderTextColor="#666D80" {...props} style={[styles.field, props.style]} />;
}

export const Heading = ({ children }: { children: ReactNode }) => (
  <Text accessibilityRole="header" style={styles.heading}>
    {children}
  </Text>
);
export const Subhead = ({ children, centered }: { children: ReactNode; centered?: boolean }) => (
  <Text accessibilityRole="header" style={[styles.subhead, centered && styles.centered]}>
    {children}
  </Text>
);
export const Body = ({ children, centered }: { children: ReactNode; centered?: boolean }) => <Text style={[styles.body, centered && styles.centered]}>{children}</Text>;

const styles = StyleSheet.create({
  centered: { textAlign: 'center' },
  button: { minHeight: 48, paddingHorizontal: 20, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  solid: { backgroundColor: ink },
  label: { fontFamily: fonts.sansBold, fontSize: 16, color: ink },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 4, borderWidth: 1.5, borderColor: ink, justifyContent: 'center' },
  chipOn: { backgroundColor: ink },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 15, color: ink },
  field: { minHeight: 48, paddingHorizontal: 14, borderWidth: 1.5, borderColor: ink, borderRadius: 4, backgroundColor: sheet, color: ink, fontFamily: fonts.sans, fontSize: 16 },
  heading: { fontFamily: fonts.serifDisplay, fontSize: 34, lineHeight: 40, color: ink },
  subhead: { fontFamily: fonts.serifDisplay, fontSize: 20, lineHeight: 26, color: ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: muted },
});
