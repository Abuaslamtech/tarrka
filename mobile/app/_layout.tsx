import '../global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GlobalLoaderModal } from '@/components/GlobalLoaderModal';
import { TradeSheetModal } from '@/components/TradeSheetModal';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { loadNetworkMode, loadWalletSession } from '@/storage/localStorage';
import { useWalletStore } from '@/store/useWalletStore';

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

  useEffect(() => {
    void (async () => {
      const [session, mode] = await Promise.all([loadWalletSession(), loadNetworkMode()]);
      useWalletStore.getState().setNetworkMode(mode);
      if (session) {
        useWalletStore.getState().setSession(session.publicKey, session.authToken);
      }
    })();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
        </Stack>
        <TradeSheetModal />
        <GlobalLoaderModal />
        <StatusBar style="light" />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
