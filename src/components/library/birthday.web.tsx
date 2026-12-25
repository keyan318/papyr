import { router } from 'expo-router';

import { Setting } from '@/components/library/setting';
import { Button } from '@/components/library/ui';
import { useReader } from '@/lib/store';

/** Their birthday, changed on the page that first asked for it. */
export function Birthday({ first }: { first?: boolean }) {
  const { birthday } = useReader();
  return (
    <Setting first={first} name="Birthday" about={birthday ? new Date(`${birthday}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Not added yet.'}>
      <Button kind="quiet" label={birthday ? 'Change' : 'Add'} onPress={() => router.push({ pathname: '/welcome', params: { you: '1' } })} />
    </Setting>
  );
}
