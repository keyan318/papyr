import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { NAVY } from '@/components/onboarding/leaf-opening';
import { SignIn } from '@/components/onboarding/sign-in';
import { isSignedIn } from '@/lib/account';
import { holdDraft, keepDraft, releaseDraft, useDraft } from '@/lib/store';
import { heldInvite } from '@/lib/together';

/** For readers who aren't signed in: those who logged out, or started before Papyr asked for an account. */
export default function SignInScreen() {
  const draft = useDraft();
  const waiting = !!draft;
  useEffect(() => {
    if (waiting) holdDraft();
  }, [waiting]);
  const onward = () => {
    const invite = heldInvite();
    if (router.canGoBack()) router.back();
    else if (draft?.guideId) router.replace({ pathname: '/write/[id]', params: { id: draft.guideId } });
    else if (invite) router.replace({ pathname: '/w/[id]', params: { id: invite } });
    else router.replace('/');
  };
  const leave = () => {
    releaseDraft();
    if (router.canGoBack() || draft) onward();
    else router.replace('/');
  };
  const done = async () => {
    // They may only have asked for an email so far.
    const kept = isSignedIn() ? await keepDraft() : null;
    // Google leaves the page and comes back to it afresh, with nowhere behind it.
    if (kept && !router.canGoBack()) router.replace({ pathname: '/book/[id]', params: { id: kept } });
    else onward();
  };
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <SignIn screen="sign-in" line={draft ? `Sign in, or make an account, to save your ${draft.title}.` : 'Sign in, or make an account.'} next={draft && 'Back to your journal'} onDone={done} onBack={leave} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: NAVY } });
