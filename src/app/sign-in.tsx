import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { NAVY } from '@/components/onboarding/leaf-opening';
import { SignIn } from '@/components/onboarding/sign-in';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** For readers who aren't signed in: those who logged out, or started before Papyr asked for an account. */
export default function SignInScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <SignIn screen="sign-in" line="Sign in, or make an account." onDone={leave} onBack={leave} />
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: NAVY } });
