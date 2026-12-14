import '../global.css'
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter'
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono'
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import 'react-native-reanimated'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { GlobalLoaderModal } from '@/components/GlobalLoaderModal'
import { TradeSheetModal } from '@/components/TradeSheetModal'
import { WalletControlSheet } from '@/components/WalletControlSheet'
import { COLORS } from '@/constants/colors'
import { usePushRegistration } from '@/hooks/usePushNotifications'
import { loadNetworkMode, loadOnboardingComplete, loadWalletSession } from '@/storage/localStorage'
import { useOnboardingStore } from '@/store/useOnboardingStore'
import { useTiltGuardStore } from '@/store/useTiltGuardStore'
import { useWalletStore } from '@/store/useWalletStore'

void SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
})

export default function RootLayout() {
  usePushRegistration()
  const router = useRouter()
  const segments = useSegments()
  const navigationState = useRootNavigationState()
  const [appReady, setAppReady] = useState(false)
  const onboardingComplete = useOnboardingStore((state) => state.complete)

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  })

  useEffect(() => {
    if ((fontsLoaded || fontError) && appReady) {
      void SplashScreen.hideAsync()
    }
  }, [fontsLoaded, fontError, appReady])

  useEffect(() => {
    void (async () => {
      const [session, mode, hasCompletedOnboarding] = await Promise.all([
        loadWalletSession(),
        loadNetworkMode(),
        loadOnboardingComplete(),
        useTiltGuardStore.getState().hydrate(),
      ])
      useWalletStore.getState().setNetworkMode(mode)
      if (session) {
        useWalletStore.getState().setSession(session.publicKey, session.authToken)
      }
      useOnboardingStore.getState().setComplete(hasCompletedOnboarding)
      setAppReady(true)
    })()
  }, [])

  useEffect(() => {
    if (!appReady || !navigationState?.key) return
    const isOnboardingRoute = segments[0] === 'onboarding'
    if (!onboardingComplete && !isOnboardingRoute) {
      router.replace('/onboarding')
    } else if (onboardingComplete && isOnboardingRoute) {
      router.replace('/(tabs)')
    }
  }, [appReady, navigationState?.key, onboardingComplete, router, segments])

  if ((!fontsLoaded && !fontError) || !appReady) {
    return null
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
            <Stack.Screen name="onboarding" />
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
  )
}
