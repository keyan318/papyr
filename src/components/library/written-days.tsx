import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Flame } from '@/components/library/streak';
import { fonts, ink, muted, rule } from '@/lib/colors';

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function Step({ label, d, disabled, onPress }: { label: string; d: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} style={[styles.step, disabled && { opacity: 0.25 }]}>
      <Svg width={18} height={18} viewBox="0 0 18 18" fill="none" stroke={ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d={d} />
      </Svg>
    </Pressable>
  );
}

/** A month at a time, with a flame on each day they wrote. `times` are when they did. */
export function WrittenDays({ times }: { times: number[] }) {
  const [today] = useState(() => new Date());
  const [back, setBack] = useState(0);
  const month = new Date(today.getFullYear(), today.getMonth() - back, 1);
  const first = new Date(times.reduce((a, b) => Math.min(a, b), today.getTime()));
  const furthest = (today.getFullYear() - first.getFullYear()) * 12 + today.getMonth() - first.getMonth();

  const written = new Set(times.map((t) => dayKey(new Date(t))));
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (month.getDay() + 6) % 7;
  const days = Array.from({ length }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1));
  const count = days.filter((d) => written.has(dayKey(d))).length;
  const name = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const total = count === 0 ? 'No days written yet' : count === 1 ? '1 day written' : `${count} days written`;

  return (
    <View>
      <View style={styles.head}>
        <View style={styles.title} accessibilityLiveRegion="polite">
          <Text accessibilityRole="header" style={styles.month}>
            {name}
          </Text>
          <Text style={styles.total}>{total}</Text>
        </View>
        <Step label="Month before" d="M11 3.500 5.500 9 11 14.500" disabled={back >= furthest} onPress={() => setBack(back + 1)} />
        <Step label="Month after" d="M7 3.500 12.500 9 7 14.500" disabled={back === 0} onPress={() => setBack(back - 1)} />
      </View>
      <View style={styles.grid} accessible accessibilityLabel={`${name}. ${total}.`}>
        {WEEK.map((d, i) => (
          <View key={i} style={styles.cell}>
            <Text style={styles.weekday}>{d}</Text>
          </View>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <View key={`lead-${i}`} style={styles.cell} />
        ))}
        {days.map((d) => {
          const on = written.has(dayKey(d));
          return (
            <View key={d.getDate()} style={styles.cell}>
              <View style={[styles.day, dayKey(d) === dayKey(today) && !on && styles.today]}>
                {on && (
                  <View style={styles.flame}>
                    <Flame size={46} lit plain />
                  </View>
                )}
                <Text style={[styles.number, d > today && styles.ahead, on && styles.numberOn]}>{d.getDate()}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  month: { fontFamily: fonts.serifDisplay, fontSize: 18, lineHeight: 24, color: ink },
  total: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: muted },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  cell: { width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' },
  weekday: { fontFamily: fonts.sansMedium, fontSize: 13, color: muted },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1.5, borderColor: ink },
  // Drawn a little larger than the day, and raised so the number sits in its widest part.
  flame: { position: 'absolute', left: -6, top: -14 },
  number: { fontFamily: fonts.sansMedium, fontSize: 15, color: ink, fontVariant: ['tabular-nums'] },
  ahead: { color: rule },
  numberOn: { fontFamily: fonts.sansBold, fontSize: 14 },
});
