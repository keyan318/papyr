import { useLocalSearchParams } from 'expo-router';

import { OpenBook } from '@/components/library/open-book';

export default function BookScreen() {
  return <OpenBook {...useLocalSearchParams<{ id: string; page?: string }>()} />;
}
