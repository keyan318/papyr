import { useEffect, useState } from 'react';

import { askForLastWords } from '@/components/book/hooks';
import { ToolButton } from '@/components/book/toolbar';
import type { SaveState } from '@/lib/store';

const WORDS = { saving: 'Saving', saved: 'Saved', failed: 'Not saved', draft: 'Not saved yet' };
/** How long the word stays up where there's no room for it beside the check. */
const SHOWS = 2000;

/** Says whether what's written is kept. Pressed, it saves at once, or for a journal that isn't kept yet, asks them to sign in. */
export function SavedCheck({ state, save, signIn }: { state: SaveState; save: () => void; signIn?: () => void }) {
  const [presses, setPresses] = useState(0);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!presses) return;
    const t = setTimeout(() => setShown(false), SHOWS);
    return () => clearTimeout(t);
  }, [presses]);

  const now = signIn ? 'draft' : state;
  const word = WORDS[now];
  const press = () => {
    // The last few words may not have left the page yet.
    askForLastWords();
    if (signIn) return signIn();
    save();
    setShown(true);
    setPresses(presses + 1);
  };
  return (
    <ToolButton icon={now === 'failed' || now === 'draft' ? 'alert' : 'check'} label={now === 'draft' ? 'Not saved yet. Sign in to save' : now === 'failed' ? 'Not saved. Try again' : now === 'saving' ? 'Saving' : 'Saved. Save again'} className={`bk-saved is-${now}`} onPress={press}>
      <span className={shown ? 'bk-saved-word is-shown' : 'bk-saved-word'}>{word}</span>
    </ToolButton>
  );
}
