import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Text, type TextInput, View } from 'react-native';

import { Setting } from '@/components/library/setting';
import { Button, Field } from '@/components/library/ui';
import { fonts } from '@/lib/colors';
import { birthdayFrom } from '@/lib/greeting';
import { updateReader, useReader } from '@/lib/store';

const shown = (birthday: string) => new Date(`${birthday}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Their birthday, typed right here in the profile. Browsers have birthday.web.tsx instead. */
export function Birthday({ first }: { first?: boolean }) {
  const { birthday } = useReader();
  const [editing, setEditing] = useState(false);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [problem, setProblem] = useState('');
  const monthBox = useRef<ComponentRef<typeof TextInput>>(null);
  const yearBox = useRef<ComponentRef<typeof TextInput>>(null);

  if (!editing) {
    const edit = () => {
      const [y = '', m = '', d = ''] = (birthday ?? '').split('-');
      setDay(d);
      setMonth(m);
      setYear(y);
      setProblem('');
      setEditing(true);
    };
    return (
      <Setting first={first} name="Birthday" about={birthday ? shown(birthday) : 'Not added yet.'}>
        <Button kind="quiet" label={birthday ? 'Change' : 'Add'} onPress={edit} />
      </Setting>
    );
  }

  const save = () => {
    const next = birthdayFrom(day, month, year, new Date());
    if (!next) return setProblem('Enter your birthday: the day, month and year.');
    updateReader({ birthday: next });
    setEditing(false);
  };
  const digits = { keyboardType: 'number-pad', selectTextOnFocus: true } as const;
  return (
    <View>
      <Setting first={first} name="Birthday" about="The day, month and year, in numbers.">
        {null}
      </Setting>
      <View style={styles.line}>
        <Field {...digits} style={styles.short} value={day} maxLength={2} placeholder="Day" accessibilityLabel="Day" autoFocus onChangeText={(t) => { setDay(t); if (t.length === 2) monthBox.current?.focus(); }} />
        <Field {...digits} ref={monthBox} style={styles.short} value={month} maxLength={2} placeholder="Month" accessibilityLabel="Month" onChangeText={(t) => { setMonth(t); if (t.length === 2) yearBox.current?.focus(); }} />
        <Field {...digits} ref={yearBox} style={styles.long} value={year} maxLength={4} placeholder="Year" accessibilityLabel="Year" returnKeyType="done" onChangeText={setYear} onSubmitEditing={save} />
      </View>
      {!!problem && (
        <Text accessibilityRole="alert" style={styles.problem}>
          {problem}
        </Text>
      )}
      <View style={[styles.line, styles.ways]}>
        <Button label="Save birthday" onPress={save} />
        <Button kind="quiet" label="Cancel" onPress={() => setEditing(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ways: { marginTop: 10, marginBottom: 12 },
  short: { flex: 1, minWidth: 0 },
  long: { flex: 1.4, minWidth: 0 },
  problem: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 21, color: '#9B1C31', marginTop: 8 },
});
