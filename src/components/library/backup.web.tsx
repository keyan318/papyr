import { useState } from 'react';

import { Button } from '@/components/library/ui';
import { Setting } from '@/components/library/setting';
import { Alert } from '@/lib/device';
import { backUp, restore } from '@/lib/store';

const problem = (e: unknown) => (e instanceof Error ? e.message : 'Try again in a moment.');

async function save() {
  const file = await backUp();
  // An iPhone has no downloads to speak of when Papyr is on its Home Screen; its share sheet can put the file in Files.
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/** Journals on the website live in one browser, so there has to be a way to take them out of it. */
export function Backup() {
  const [busy, setBusy] = useState('');
  const attempt = async (doing: string, failed: string, work: () => Promise<void>) => {
    setBusy(doing);
    try {
      await work();
    } catch (e) {
      Alert.alert(failed, problem(e));
    }
    setBusy('');
  };
  const choose = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      attempt('restore', 'Your journals weren’t added', async () => {
        const n = await restore(file);
        Alert.alert(n ? `${n} ${n === 1 ? 'journal' : 'journals'} added` : 'Nothing to add', n ? undefined : 'Every journal in that copy is already here.');
      });
    };
    input.click();
  };
  return (
    <>
      <Setting name="Save a copy" about="Your journals are kept only here, in this browser. Save them all to a file now and then, photos included.">
        <Button kind="quiet" label={busy === 'save' ? 'Saving…' : 'Save'} disabled={!!busy} onPress={() => attempt('save', 'The copy wasn’t saved', save)} />
      </Setting>
      <Setting name="Add from a copy" about="Bring in journals from a saved file, like one from your other device.">
        <Button kind="quiet" label={busy === 'restore' ? 'Adding…' : 'Choose'} disabled={!!busy} onPress={choose} />
      </Setting>
    </>
  );
}
