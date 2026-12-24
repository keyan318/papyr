import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk';
import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { Landing } from '@/components/library/landing';
import { Launch } from '@/components/onboarding/launch';
import { loadBooks } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsReady] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    YoungSerif_400Regular,
    // Lettering for covers, one weight each.
    EBGaramond_700Bold: require('@expo-google-fonts/eb-garamond/700Bold/EBGaramond_700Bold.ttf'),
    CourierPrime_700Bold: require('@expo-google-fonts/courier-prime/700Bold/CourierPrime_700Bold.ttf'),
    Caveat_700Bold: require('@expo-google-fonts/caveat/700Bold/Caveat_700Bold.ttf'),
  });

  // A friend opening a shared journal, or someone reading the privacy page, goes straight to it, without Papyr's own opening.
  const pathname = usePathname();
  const [visiting] = useState(() => pathname.startsWith('/j/') || pathname === '/privacy');

  useEffect(() => {
    loadBooks();
  }, []);
  useEffect(() => {
    if (fontsReady && visiting) SplashScreen.hide();
  }, [fontsReady, visiting]);

  if (!fontsReady) return null;
  // The website is only for reading: a browser has nowhere to keep a journal, so writing there would be lost.
  if (Platform.OS === 'web' && !__DEV__ && !visiting) return <Landing />;

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#D3DEE7' } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
        <Stack.Screen name="auth" options={{ animation: 'fade' }} />
        <Stack.Screen name="j/[id]" options={{ animation: 'fade' }} />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="new" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="read/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="share/[id]" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="cover/[id]" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="places/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="where/[id]" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="shelves/[id]" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="organize/[id]" options={{ presentation: 'fullScreenModal' }} />
      </Stack>
      {!visiting && <Launch />}
    </>
  );
}
