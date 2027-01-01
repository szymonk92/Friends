import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DefaultTheme, ThemeProvider, Stack, router } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import 'react-native-reanimated';
import { PaperProvider } from 'react-native-paper';
import { FzConfirmHost } from '@/components/FzDialog';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FloatingDevTools } from '@react-buoy/core';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import ChainLockSplash from '@/components/ChainLockSplash';
import { runMigrations } from '@/lib/db/migrate';
import { checkOnboardingComplete } from './onboarding';
import { appLogger, logPerformance } from '@/lib/logger';
import { useSettings } from '@/store/useSettings';
import { clearLastNotificationResponse, useLastNotificationResponse } from 'expo-notifications';
import { setupNotifications } from '@/lib/notifications/setup';
import { createTheme } from '@/lib/theme';
import { fz, fzText } from '@/lib/design/tokens';
import * as Sentry from '@sentry/react-native';
import { redactQueryParams } from '@/lib/utils/redact';
import { clearExports } from '@/lib/export/clear-exports';

Sentry.init({
  dsn: 'https://dbe446a4b72a4544455d457e63b864b5@o4510194904137728.ingest.de.sentry.io/4510509906722896',

  // This app holds private notes about people: crash reports only. No IP or user data, no
  // log capture, no session replay, and no console text in breadcrumbs.
  sendDefaultPii: false,
  enableLogs: false,
  beforeBreadcrumb: (crumb) => (crumb.category === 'console' ? null : crumb),
  // A failed query's message carries the row values (notes, phones).
  beforeSend: (event) => {
    for (const e of event.exception?.values ?? []) if (e.value) e.value = redactQueryParams(e.value);
    return event;
  },

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});
import i18n from '@/lib/i18n';
import '@/lib/i18n/types'; // Import type definitions

// Release builds: silence debug logging (61+ console.log calls in hooks/lib); keep warn/error.
if (!__DEV__) {
  console.log = console.info = console.debug = () => {};
}

// Create QueryClient instance
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

// Minimum time the animated ChainLockSplash stays on screen — long enough to
// see the links slide in and snap (~1.4s into its 2.8s loop), so it isn't cut
// off mid-animation when migrations/onboarding resolve in milliseconds.
const MIN_SPLASH_MS = 1700;

export default Sentry.wrap(function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    InstrumentSans: require('../lib/fonts/InstrumentSans-VariableFont_wdth,wght.ttf'),
    Inter: require('../lib/fonts/Inter-VariableFont_opsz,wght.ttf'),
    SpaceGrotesk: require('../lib/fonts/SpaceGrotesk-VariableFont.ttf'),
    PlayfairDisplay: require('../lib/fonts/PlayfairDisplay-VariableFont_wght.ttf'),
    ...FontAwesome.font,
  });
  const [appReady, setAppReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [dbFailed, setDbFailed] = useState(false);
  const splashShownAt = useRef(0);

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      const perf = logPerformance(appLogger, 'appInitialization');
      appLogger.info('App starting', { fontsLoaded: true });

      // Reveal the animated loader while migrations/onboarding check run.
      SplashScreen.hideAsync();
      splashShownAt.current = Date.now();

      // Hold the animated splash for one full lock-in cycle so it's actually
      // seen, instead of getting swapped out mid-animation when local DB work
      // (migrations/onboarding check) finishes in milliseconds.
      const revealApp = () => {
        const elapsed = Date.now() - splashShownAt.current;
        const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
        setTimeout(() => setAppReady(true), remaining);
      };

      // Run database migrations on app start
      runMigrations()
        .then(async () => {
          appLogger.info('Database migrations completed');

          // Check if onboarding is complete
          const onboardingComplete = await checkOnboardingComplete();
          appLogger.debug('Onboarding status', { complete: onboardingComplete });

          // Redirect happens in RootLayoutNav once the Stack is mounted —
          // navigating while the splash is up remounts this layout in a loop.
          setNeedsOnboarding(!onboardingComplete);

          perf.end(true);
          revealApp();
        })
        .catch((err) => {
          appLogger.error('Migration failed', { error: String(err) });
          Sentry.captureException(err);
          perf.end(false);
          setDbFailed(true);
        });
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }
  if (dbFailed) {
    // Opening the app on a broken database would hide data or save it in the wrong place.
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: fz.s.edge, backgroundColor: fz.paper }}>
        <Text style={fzText.title}>{i18n.t('dbError.title')}</Text>
        <Text style={[fzText.sub, { marginTop: fz.s.md }]}>{i18n.t('dbError.message')}</Text>
      </View>
    );
  }
  if (!appReady) {
    return <ChainLockSplash />;
  }

  return <RootLayoutNav needsOnboarding={needsOnboarding} />;
});

function RootLayoutNav({ needsOnboarding }: { needsOnboarding: boolean }) {
  const {
    fontFamily, loadFontFamily,
    loadApiKey, loadGeminiApiKey, loadSelectedModel,
    loadOllamaApiKey, loadOllamaBaseUrl, loadOllamaModel,
  } = useSettings();

  useEffect(() => {
    loadFontFamily();
    loadApiKey();
    loadGeminiApiKey();
    loadSelectedModel();
    loadOllamaApiKey();
    loadOllamaBaseUrl();
    loadOllamaModel();
    setupNotifications().catch(() => {});
    clearExports();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only: store loaders are stable
  }, []);

  // Child effects run first, so the Stack below is mounted by now.
  useEffect(() => {
    if (needsOnboarding) {
      appLogger.info('Redirecting to onboarding');
      router.replace('/onboarding');
    }
  }, [needsOnboarding]);

  // A tapped reminder opens the person it is about, also when it started the app.
  const tapped = useLastNotificationResponse();
  useEffect(() => {
    const personId = tapped?.notification.request.content.data?.personId;
    if (needsOnboarding || typeof personId !== 'string') return;
    clearLastNotificationResponse();
    router.push(`/person/${personId}`);
  }, [tapped, needsOnboarding]);

  // Force light themes: the app is redesigned to a light B&W FriendZ design
  // (fz.paper surfaces). Following the system dark mode left Paper inputs /
  // dialogs dark-on-light and unreadable. Keep everything light regardless of
  // the OS theme until color support is intentionally added.
  const paperTheme = createTheme(fontFamily, false);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={paperTheme}>
          <ThemeProvider value={DefaultTheme}>
            {/* Native headers off everywhere: every screen renders <AppBar>. */}
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
              {/* gestureEnabled off: the iOS sheet's swipe-down-to-dismiss fights the quiz's swipe-down = skip. */}
              <Stack.Screen name="food-quiz" options={{ presentation: 'modal', gestureEnabled: false }} />
              <Stack.Protected guard={__DEV__}>
                <Stack.Screen name="dev" options={{ presentation: 'modal' }} />
                <Stack.Screen name="developer/playground" options={{ presentation: 'modal' }} />
                <Stack.Screen name="dev-logs" />
              </Stack.Protected>
              <Stack.Screen name="documentation" options={{ presentation: 'modal' }} />
            </Stack>
            <FzConfirmHost />
            {__DEV__ && <FloatingDevTools environment="local" userRole="admin" />}
          </ThemeProvider>
        </PaperProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
