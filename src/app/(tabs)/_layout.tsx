import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';

import { TabBar } from '@/components/library/tab-bar';
import { TopBar } from '@/components/library/top-bar';
import { paper } from '@/lib/colors';
import { prepareSounds } from '@/lib/sounds';
import { useWide } from '@/lib/wide';

export default function TabsLayout() {
  useEffect(prepareSounds, []);
  // Wide screens have the menu in Frame instead.
  const { wide } = useWide();
  return (
    <Tabs style={styles.tabs}>
      {!wide && <TopBar />}
      <TabSlot style={styles.slot} />
      {!wide && <TabBar />}
      {/* Declares the routes; TabBar draws them. */}
      <TabList style={styles.hidden}>
        <TabTrigger name="home" href="/" />
        <TabTrigger name="shelf" href="/shelf" />
        <TabTrigger name="profile" href="/profile" />
        <TabTrigger name="settings" href="/settings" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({ tabs: { flex: 1, backgroundColor: paper }, slot: { flex: 1, minHeight: 0 }, hidden: { display: 'none' } });
