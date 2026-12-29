import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium';
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold';
import { HankenGrotesk_700Bold } from '@expo-google-fonts/hanken-grotesk/700Bold';
import { reloadAppAsync } from 'expo';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import 'react-native-reanimated';

import { palettes } from '@/constants/theme';
import { useTheme } from '@/hooks/useTheme';
import { configureNotifications } from '@/lib/notifications';
import { runAutoBackup } from '@/lib/phoneBackup';
import { timeZoneChanged } from '@/lib/timeZone';
import { useAppStore } from '@/store/useAppStore';
import { AskHost } from '@/components/AskHost';
import { RecordsUnreadable } from '@/components/RecordsUnreadable';
import { ToastHost } from '@/components/ToastHost';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

SplashScreen.preventAutoHideAsync();

function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const ready = useAppStore((state) => state.ready);
  const profileComplete = useAppStore((state) => state.profileComplete);

  useEffect(() => {
    if (!ready) return;
    const onOnboarding = String(segments[0] ?? '') === 'onboarding';
    if (!profileComplete && !onOnboarding) {
      router.replace('/onboarding' as never);
    }
  }, [ready, profileComplete, segments, router]);

  return <>{children}</>;
}

export default function RootLayout() {
  const ready = useAppStore((state) => state.ready);
  const unreadable = useAppStore((state) => state.unreadable);
  const theme = useTheme();
  const hydrate = useAppStore((state) => state.hydrate);
  const refreshOnFocus = useAppStore((state) => state.refreshOnFocus);
  const c = palettes[theme];
  const [fontsLoaded, fontError] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
  });

  // Yazı tipi yüklenemezse telefonunkiyle açılır.
  const fontsReady = fontsLoaded || fontError !== null;

  const open = useCallback(async () => {
    await hydrate();
    void runAutoBackup();
  }, [hydrate]);

  useEffect(() => {
    void configureNotifications().then(open);
  }, [open]);

  // `ready`, kayıtlar okununca gelir; açılış ekranı bildirimlerin yeniden kurulmasını beklemez.
  useEffect(() => {
    if ((ready || unreadable) && fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready, unreadable, fontsReady]);

  // Hiç kapatılmayan uygulamada da sabah özeti ileri günlere uzasın, günü gelen yedek alınsın.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // Başka ülkede öne gelince saatler ve bildirimler eski dilime göre kalmasın.
      if (timeZoneChanged()) {
        void reloadAppAsync('Saat dilimi değişti');
        return;
      }
      void refreshOnFocus();
      void runAutoBackup();
    });
    return () => listener.remove();
  }, [refreshOnFocus]);

  if (unreadable && fontsReady) {
    return (
      <>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        <RecordsUnreadable onRetry={open} />
      </>
    );
  }

  if (!ready || !fontsReady) {
    return (
      <View style={{ flex: 1, backgroundColor: palettes.light.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={palettes.light.accent} />
      </View>
    );
  }

  const navTheme = {
    ...(theme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: c.bg,
      card: c.bg,
      text: c.text,
      border: c.line,
      primary: c.accent,
    },
  };

  return (
    <View style={{ flex: 1 }}>
      <ThemeProvider value={navTheme}>
        <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
        <OnboardingGate>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.bg },
              animation: 'default',
            }}>
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen
              name="settings"
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
                gestureEnabled: true,
                fullScreenGestureEnabled: true,
              }}
            />
            <Stack.Screen
              name="privacy"
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
                gestureEnabled: true,
              }}
            />
            <Stack.Screen name="course" options={{ animation: 'ios_from_right', gestureEnabled: true }} />
            <Stack.Screen name="terms" options={{ animation: 'ios_from_right', gestureEnabled: true }} />
            <Stack.Screen name="average" options={{ animation: 'ios_from_right', gestureEnabled: true }} />
            {/* Yalnızca Ayarlar'dan açılır; Ayarlar modal olduğu için bu da öyle. */}
            <Stack.Screen
              name="holidays"
              options={{ presentation: 'modal', animation: 'slide_from_right', gestureEnabled: true }}
            />
            <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          </Stack>
          <ToastHost />
          <AskHost />
        </OnboardingGate>
      </ThemeProvider>
    </View>
  );
}
