import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { NAVY } from '@/components/onboarding/leaf-opening';
import { SignIn } from '@/components/onboarding/sign-in';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** For readers who skipped the account on their first visit. */
export default function SignInScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <SignIn screen="sign-in" line="Sign in, or make an account." onDone={leave} onSkip={leave} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: NAVY } });
