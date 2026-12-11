import '../global.css';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GlobalLoaderModal } from '@/components/GlobalLoaderModal';
import { TradeSheetModal } from '@/components/TradeSheetModal';
import { WalletControlSheet } from '@/components/WalletControlSheet';
import { COLORS } from '@/constants/colors';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { loadNetworkMode, loadWalletSession } from '@/storage/localStorage';
import { useTiltGuardStore } from '@/store/useTiltGuardStore';
import { useWalletStore } from '@/store/useWalletStore';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export default function RootLayout() {
  usePushNotifications();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    void (async () => {
      const [session, mode] = await Promise.all([
        loadWalletSession(),
        loadNetworkMode(),
        useTiltGuardStore.getState().hydrate(),
      ]);
      useWalletStore.getState().setNetworkMode(mode);
      if (session) {
        useWalletStore.getState().setSession(session.publicKey, session.authToken);
      }
    })();
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: COLORS.canvas }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: COLORS.canvas },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="scan"
              options={{
                presentation: 'fullScreenModal',
                animation: 'slide_from_bottom',
              }}
            />
          </Stack>
          <TradeSheetModal />
          <WalletControlSheet />
          <GlobalLoaderModal />
          <StatusBar style="light" />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
