import * as Haptics from 'expo-haptics'
import { ArrowLeft, ArrowRight, Check, Wallet } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TarkkaMark } from '@/assets/icons/TarkkaMark'
import { COLORS } from '@/constants/colors'
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession'
import { saveOnboardingComplete } from '@/storage/localStorage'
import { useOnboardingStore } from '@/store/useOnboardingStore'
import { useWalletSheetStore } from '@/store/useWalletSheetStore'

const PAGES = [
  {
    title: 'Know your exit value',
    body: 'A position worth $100 on paper might return less when you sell. Tarkka estimates the difference using pool liquidity.',
  },
  {
    title: 'Review before you sign',
    body: 'Prices and fees can change. Check the latest quote, then decide whether to approve the trade in your wallet.',
  },
  {
    title: 'Choose a network',
    body: 'Connect your wallet to trade, or explore a sample portfolio on Devnet.',
  },
] as const

export function OnboardingScreen() {
  const { connect, networkMode, setNetworkMode } = useMobileWalletSession()
  const setDemoPreview = useWalletSheetStore((state) => state.setDemoPreview)
  const setOnboardingComplete = useOnboardingStore((state) => state.setComplete)
  const [page, setPage] = useState(0)
  const [isConnecting, setIsConnecting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const current = PAGES[page]
  const isLastPage = page === PAGES.length - 1

  const finish = async (sample: boolean) => {
    void Haptics.selectionAsync()
    if (sample) {
      setDemoPreview(true)
      setNetworkMode('devnet')
    }
    try {
      await saveOnboardingComplete()
      setOnboardingComplete(true)
    } catch {
      setErrorMessage('Could not save your onboarding choice. Please try again.')
    }
  }

  const handleConnect = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    setErrorMessage(null)
    setIsConnecting(true)
    const result = await connect()
    setIsConnecting(false)
    if (result.ok) {
      await finish(false)
    } else {
      setErrorMessage(result.error)
    }
  }

  const advance = () => {
    void Haptics.selectionAsync()
    setErrorMessage(null)
    setPage((value) => Math.min(value + 1, PAGES.length - 1))
  }

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <View className="flex-1 px-5">
        <View className="h-14 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <TarkkaMark size={25} />
            <Text className="font-display-semibold text-[16px] text-primary">Tarkka</Text>
          </View>
          <Pressable
            disabled={isConnecting}
            onPress={() => void finish(false)}
            accessibilityRole="button"
            accessibilityLabel="Skip introduction"
            hitSlop={10}
            className="px-2 py-3"
          >
            <Text className="font-sans-semibold text-[13px] text-secondary">Skip</Text>
          </Pressable>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 20 }}
          showsVerticalScrollIndicator={false}
        >
          <View key={page}>
            <Text className="font-sans-medium text-xs text-secondary">
              Step {page + 1} of {PAGES.length}
            </Text>
            <Text accessibilityRole="header" className="mt-2 font-display text-[23px] leading-7 text-primary">
              {current.title}
            </Text>
            <Text className="mt-2 font-sans text-sm leading-[21px] text-secondary">{current.body}</Text>
            {page === 0 && (
              <View className="mt-6 rounded-2xl bg-surface p-4">
                <View className="flex-row items-center justify-between gap-3">
                  <View className="flex-1">
                    <Text className="font-sans text-xs text-secondary">Paper value</Text>
                    <Text className="mt-1 font-display text-2xl text-primary">$100</Text>
                  </View>
                  <ArrowRight size={16} color={COLORS.secondary} />
                  <View className="flex-1 items-end">
                    <Text className="font-sans text-xs text-secondary">Estimated exit</Text>
                    <Text className="mt-1 font-display text-2xl text-brand-emerald">~$92</Text>
                  </View>
                </View>
                <View className="mt-4 h-1 rounded-full bg-hairline-bright">
                  <View className="h-full w-[92%] rounded-full bg-brand-emerald" />
                </View>
                <Text className="mt-3 font-sans text-xs text-secondary">Example · $8 difference</Text>
              </View>
            )}
            {page === 1 && (
              <View className="mt-5 gap-4">
                {['Asset and amount to sell', 'Minimum you’ll receive', 'Network fees and price impact'].map(
                  (label) => (
                    <View key={label} className="flex-row items-center gap-3">
                      <Check size={16} color={COLORS.emerald} />
                      <Text className="flex-1 font-sans-medium text-sm text-primary">{label}</Text>
                    </View>
                  ),
                )}
              </View>
            )}
            {isLastPage && (
              <View className="mt-5 gap-2">
                {(['devnet', 'mainnet'] as const).map((mode) => {
                  const selected = mode === networkMode
                  const dev = mode === 'devnet'
                  return (
                    <Pressable
                      key={mode}
                      disabled={isConnecting}
                      onPress={() => {
                        setErrorMessage(null)
                        setNetworkMode(mode)
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={dev ? 'Devnet simulated orders' : 'Mainnet real trades'}
                      className="flex-row items-center gap-2 rounded-2xl border p-4"
                      style={{
                        backgroundColor: selected ? COLORS.surface : COLORS.canvas,
                        borderColor: selected ? COLORS.emerald : COLORS.hairlineBright,
                      }}
                    >
                      <View className="flex-1">
                        <Text className="font-sans-semibold text-sm text-primary">{dev ? 'Devnet' : 'Mainnet'}</Text>
                        <Text className="mt-1 font-sans text-xs text-secondary">
                          {dev ? 'Simulated orders · no real assets' : 'Real trades · uses your funds'}
                        </Text>
                      </View>
                      {selected && <Check size={16} color={COLORS.emerald} />}
                    </Pressable>
                  )
                })}
              </View>
            )}
          </View>
        </ScrollView>

        {errorMessage ? (
          <View
            className="mb-3 rounded-2xl border p-3"
            style={{ backgroundColor: COLORS.crimsonSoft, borderColor: COLORS.crimsonBorder }}
            accessibilityLiveRegion="polite"
          >
            <Text className="font-sans text-[13px] leading-5 text-brand-crimson">{errorMessage}</Text>
          </View>
        ) : null}

        <View className="flex-row items-center gap-3 pb-2 pt-2">
          {page > 0 && (
            <Pressable
              key="previous"
              disabled={isConnecting}
              onPress={() => {
                setErrorMessage(null)
                setPage(page - 1)
              }}
              accessibilityRole="button"
              accessibilityLabel="Previous introduction step"
              className="h-12 w-12 items-center justify-center rounded-full bg-surface-elevated"
            >
              <ArrowLeft size={17} color={COLORS.primary} />
            </Pressable>
          )}
          <Pressable
            key={isLastPage ? 'connect' : 'continue'}
            onPress={() => (isLastPage ? void handleConnect() : advance())}
            disabled={isConnecting}
            accessibilityRole="button"
            accessibilityLabel={isLastPage ? 'Connect Solana wallet and continue' : 'Continue introduction'}
            className="min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-full bg-brand-emerald px-4 py-3 active:scale-[0.98]"
          >
            {isLastPage && <Wallet size={17} color={COLORS.canvas} />}
            <Text className="shrink font-sans-bold text-sm text-canvas">
              {isLastPage ? (isConnecting ? 'Connecting…' : 'Connect Solana wallet') : 'Continue'}
            </Text>
            {!isLastPage && <ArrowRight size={16} color={COLORS.canvas} />}
          </Pressable>
        </View>
        {isLastPage && (
          <Pressable
            onPress={() => void finish(true)}
            disabled={isConnecting}
            accessibilityRole="button"
            accessibilityLabel="Explore labeled sample data"
            className="items-center py-3"
          >
            <Text className="font-sans-semibold text-sm text-secondary">Explore sample data</Text>
          </Pressable>
        )}
      </View>
    </SafeAreaView>
  )
}
