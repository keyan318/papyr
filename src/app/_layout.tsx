import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk';
import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { Frame } from '@/components/library/frame';
import { Landing } from '@/components/library/landing';
import { Unsaved } from '@/components/library/unsaved';
import { Launch } from '@/components/onboarding/launch';
import { enter, useInBrowser, useInside } from '@/lib/arrival';
import { endLaunch } from '@/lib/launch';
import { startSaving } from '@/lib/saved';
import { loadBooks } from '@/lib/store';
import { catchUp } from '@/lib/together';

const web = Platform.OS === 'web';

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

  // A friend opening a shared journal, an invitation or a guided journal they were sent, or someone reading the privacy page, goes straight to it, without Papyr's own opening.
  const pathname = usePathname();
  const [visiting] = useState(() => /^\/(j|w|write)\//.test(pathname) || pathname === '/privacy');

  useEffect(() => {
    loadBooks().then(catchUp);
    startSaving();
  }, []);
  useEffect(() => {
    if (!fontsReady || !visiting) return;
    SplashScreen.hide();
    // There was no opening to wait for.
    endLaunch();
  }, [fontsReady, visiting]);

  // On the website, the front page stands at the door until someone starts writing. Every other address is past it.
  const inside = useInside();
  const inBrowser = useInBrowser();
  const atDoor = web && !__DEV__ && !visiting && pathname === '/' && !inside;
  useEffect(() => {
    if (!web || visiting || atDoor) return;
    enter();
    document.documentElement.classList.remove('is-in');
  }, [visiting, atDoor]);

  if (!fontsReady) return null;
  if (atDoor) return <Landing />;
  // The library is in the reader's browser, so there's nothing to prepare on the server.
  if (web && !visiting && !inBrowser) return null;

  return (
    <>
      <Frame>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#D3DEE7' } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
          <Stack.Screen name="auth" options={{ animation: 'fade' }} />
          <Stack.Screen name="j/[id]" options={{ animation: 'fade' }} />
          <Stack.Screen name="w/[id]" options={{ animation: 'fade' }} />
          <Stack.Screen name="write/[id]" options={{ animation: 'fade' }} />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="new" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="read/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="pdf" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="share/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="together/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="cover/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="places/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="where/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="shelves/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="organize/[id]" options={{ presentation: 'fullScreenModal' }} />
        </Stack>
      </Frame>
      {!visiting && <Launch />}
      {web && <Unsaved />}
    </>
  );
}
