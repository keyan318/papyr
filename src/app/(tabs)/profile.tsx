import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Body, Button } from '@/components/library/ui';
import { WrittenDays } from '@/components/library/written-days';
import { logOut, useAccount } from '@/lib/account';
import { fonts, ink, muted, paper, rule } from '@/lib/colors';
import { isBlank } from '@/lib/model';
import { tapFeedback } from '@/lib/sounds';
import { updateReader, useBooks, useReader } from '@/lib/store';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Setting({ name, about, children }: { name: string; about: string; children: ReactNode }) {
  return (
    <View style={styles.setting}>
      <View style={styles.settingText}>
        <Text style={styles.settingName}>{name}</Text>
        <Body>{about}</Body>
      </View>
      {children}
    </View>
  );
}

/** Your name, the days you wrote, and the few things there are to set. */
export default function ProfileScreen() {
  const reader = useReader();
  const books = useBooks();
  const account = useAccount();

  const pages = books.flatMap((b) => b.pages).filter((p) => !isBlank(p));
  const pictures = pages.reduce((n, p) => n + p.media.length, 0);
  const made = [count(books.length, 'journal', 'journals'), count(pages.length, 'page', 'pages'), pictures > 0 && count(pictures, 'photo or video', 'photos and videos')].filter(Boolean).join(', ');

  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <View>
        <TextInput
          value={reader.name}
          onChangeText={(name) => updateReader({ name })}
          placeholder="Add your name"
          placeholderTextColor="#666D80"
          accessibilityLabel="Your name"
          autoCapitalize="words"
          returnKeyType="done"
          maxLength={40}
          style={styles.name}
        />
        <Text style={styles.made}>{made}</Text>
        <Text style={styles.made}>With Papyr since {new Date(reader.since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
      </View>

      <WrittenDays times={pages.map((p) => p.createdAt)} />

      <View>
        <Setting name="Tab sounds" about="A soft sound when you change tabs.">
          <Switch
            value={reader.sounds}
            onValueChange={(sounds) => {
              updateReader({ sounds });
              if (sounds) tapFeedback('profile');
            }}
            accessibilityLabel="Tab sounds"
            trackColor={{ true: '#2F49A6', false: '#8D9AB5' }}
            thumbColor="#FFFFFF"
          />
        </Setting>
        <Setting name="Marcus’s story" about="Watch the welcome again.">
          <Button kind="quiet" label="Watch" onPress={() => router.push('/welcome')} />
        </Setting>
        <Setting name="Account" about={account ? (account.email ?? 'Signed in') : 'You’re using Papyr without an account.'}>
          {account ? <Button kind="quiet" label="Log out" onPress={() => logOut().catch(() => {})} /> : <Button kind="quiet" label="Sign in" onPress={() => router.push('/sign-in')} />}
        </Setting>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  name: { fontFamily: fonts.serifDisplay, fontSize: 30, color: ink, padding: 0, minHeight: 48 },
  made: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: muted },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72, paddingVertical: 12, borderTopWidth: 1, borderColor: rule },
  settingText: { flex: 1 },
  settingName: { fontFamily: fonts.sansBold, fontSize: 16, color: ink },
});
