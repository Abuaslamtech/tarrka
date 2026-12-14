import Clipboard from '@react-native-clipboard/clipboard';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownLeft,
  Bell,
  Camera,
  ClipboardPaste,
  Flashlight,
  RefreshCw,
  Search,
  Share2,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ReticleFrame } from '@/assets/icons/ReticleFrame';
import { TarkkaMark } from '@/assets/icons/TarkkaMark';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { CreateAlertModal } from '@/components/CreateAlertModal';
import { ExitGradeBadge } from '@/components/ExitGradeBadge';
import { SkeletonCard } from '@/components/SkeletonCard';
import { TickerAvatar } from '@/components/TickerAvatar';
import { COLORS } from '@/constants/colors';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useRealityCheck } from '@/hooks/useRealityCheck';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { formatTokenPriceUsd, formatUsd } from '@/utils/format';

export function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [alertModalVisible, setAlertModalVisible] = useState(false);

  const realityCheck = useRealityCheck();
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const { expoPushToken } = usePushNotifications();

  const reticleScale = useSharedValue(1);
  const sweepY = useSharedValue(0);
  const result = realityCheck.data;

  useEffect(() => {
    reticleScale.value = withRepeat(
      withTiming(1.025, { duration: 1600, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    sweepY.value = withRepeat(
      withTiming(176, { duration: 2000, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [reticleScale, sweepY]);

  useEffect(() => {
    if (result) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [result]);

  const reticleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reticleScale.value }],
  }));

  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sweepY.value }],
  }));

  const runCheck = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setInputError('Paste a Solana token address or DEX link first.');
      return;
    }
    setInputError(null);
    realityCheck.mutate({ input: trimmed, sizeUsd: 100 });
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!data || data === lastScannedCode || realityCheck.isPending) {
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setLastScannedCode(data);
    setManualInput(data);
    runCheck(data);
  };

  const handlePasteLink = async () => {
    void Haptics.selectionAsync();
    const pasted = (await Clipboard.getString()).trim();
    if (!pasted) {
      setInputError('Clipboard is empty. Copy a DexScreener, Pump.fun, or token address first.');
      return;
    }
    setManualInput(pasted);
    runCheck(pasted);
  };

  const handleReset = () => {
    setLastScannedCode(null);
    setInputError(null);
    realityCheck.reset();
  };

  const handleClose = () => {
    void Haptics.selectionAsync();
    setTorchOn(false);
    router.back();
  };

  const handleShareVerdict = async () => {
    if (!result) return;
    void Haptics.selectionAsync();
    const warningLine = result.warnings[0] ? `\nWarning: ${result.warnings[0]}` : '';
    await Share.share({
      message: `Tarkka Reality Check${result.sampleData ? ' · Sample data' : ''} · ${result.headline.source === 'jupiter' ? 'Jupiter quote' : 'Estimate'} — ${result.symbol} (${result.grade})\nPut in $${result.headline.putInUsd} → get back ~$${result.headline.getBackUsd.toFixed(2)} (${result.headline.haircutPct.toFixed(1)}% impact)\nPool liquidity: ${formatUsd(result.liquidityUsd, 0)}${warningLine}`,
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <View className="relative flex-1 overflow-hidden bg-canvas">
        {/* Camera Viewport */}
        {permission?.granted ? (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            flash="off"
            animateShutter={false}
            enableTorch={torchOn}
            onBarcodeScanned={handleBarcodeScanned}
          />
        ) : (
          <View className="flex-1 items-center justify-center bg-canvas px-8 pb-48">
            <View className="h-20 w-20 items-center justify-center rounded-full border border-hairline-bright bg-surface">
              <TarkkaMark size={40} />
            </View>
            <Text className="mt-5 text-center font-display text-xl text-primary">
              Reality Check
            </Text>
            <Text className="mt-2 text-center font-sans text-xs leading-5 text-secondary">
              Scan a token QR code or paste any DexScreener, Birdeye, Jupiter, Pump.fun, or Solscan
              link to see what you actually get back.
            </Text>
            {permission && !permission.granted ? (
              <Pressable
                onPress={() => void requestPermission()}
                className="mt-5 flex-row items-center gap-2 rounded-full bg-brand-emerald px-6 py-3 active:scale-[0.97]"
              >
                <Camera size={15} color={COLORS.canvas} />
                <Text className="font-display text-xs text-canvas">Enable Camera</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {/* Top & Bottom Scrims */}
        {permission?.granted ? (
          <>
            <View pointerEvents="none" className="absolute left-0 right-0 top-0 h-28">
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="camTopScrim" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={COLORS.canvas} stopOpacity="0.88" />
                    <Stop offset="100%" stopColor={COLORS.canvas} stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#camTopScrim)" />
              </Svg>
            </View>

            <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 h-64">
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="camBottomScrim" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={COLORS.canvas} stopOpacity="0" />
                    <Stop offset="55%" stopColor={COLORS.canvas} stopOpacity="0.78" />
                    <Stop offset="100%" stopColor={COLORS.canvas} stopOpacity="0.98" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#camBottomScrim)" />
              </Svg>
            </View>
          </>
        ) : null}

        {/* Top HUD */}
        <View className="absolute left-4 right-4 top-3 flex-row items-center justify-between">
          <Pressable
            onPress={handleClose}
            accessibilityLabel="Close Scanner"
            className="h-10 w-10 items-center justify-center rounded-full border border-hairline-bright active:scale-[0.94]"
            style={{ backgroundColor: COLORS.overlayGlass }}
          >
            <X size={17} color={COLORS.primary} />
          </Pressable>

          <View
            className="flex-row items-center gap-2 rounded-full border border-hairline-bright px-3.5 py-2"
            style={{ backgroundColor: COLORS.overlayGlass }}
          >
            <View
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: realityCheck.isPending ? COLORS.amber : COLORS.emerald,
              }}
            />
            <Text className="font-mono-bold text-[10px] uppercase tracking-wider text-primary">
              {realityCheck.isPending
                ? 'CHECKING EXIT...'
                : result
                  ? 'VERDICT READY'
                  : 'REALITY CHECK'}
            </Text>
          </View>

          {permission?.granted && !result ? (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setTorchOn((prev) => !prev);
              }}
              accessibilityLabel="Toggle Flashlight"
              className="h-10 w-10 items-center justify-center rounded-full border border-hairline-bright active:scale-[0.94]"
              style={{
                backgroundColor: torchOn ? COLORS.emeraldSoft : COLORS.overlayGlass,
              }}
            >
              <Flashlight size={16} color={torchOn ? COLORS.emerald : COLORS.primary} />
            </Pressable>
          ) : (
            <View className="h-10 w-10" />
          )}
        </View>

        {/* Center Reticle */}
        {permission?.granted && !result && !realityCheck.isPending ? (
          <View
            pointerEvents="none"
            className="absolute inset-0 items-center justify-center pb-44"
          >
            <Animated.View style={reticleStyle} className="relative items-center justify-center">
              <ReticleFrame size={220} locked={realityCheck.isPending} />
              <View className="absolute inset-x-7 top-7 h-[164px] overflow-hidden">
                <Animated.View style={sweepStyle}>
                  <Svg width="100%" height={18} viewBox="0 0 180 18" preserveAspectRatio="none">
                    <Defs>
                      <LinearGradient id="scanBeam" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0%" stopColor={COLORS.emerald} stopOpacity="0" />
                        <Stop offset="75%" stopColor={COLORS.emerald} stopOpacity="0.22" />
                        <Stop offset="100%" stopColor={COLORS.emerald} stopOpacity="0.9" />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="180" height="18" fill="url(#scanBeam)" />
                  </Svg>
                </Animated.View>
              </View>
            </Animated.View>

            <Text className="mt-4 rounded-xl bg-canvas px-4 py-2 text-center font-sans-medium text-[13px] text-primary">
              Scan a token QR code or enter a link below
            </Text>
          </View>
        ) : null}

        {/* Bottom Deck */}
        <View className="absolute bottom-0 left-0 right-0 max-h-[78%] px-4 pb-5">
          {realityCheck.isPending ? (
            <View className="rounded-3xl border border-hairline-bright bg-surface p-4">
              <Text className="mb-2 font-sans-semibold text-sm text-primary">
                Running Reality Check...
              </Text>
              <SkeletonCard />
            </View>
          ) : result ? (
            <ScrollView
              showsVerticalScrollIndicator={false}
              className="rounded-3xl border border-hairline-bright bg-surface"
              contentContainerStyle={{ padding: 18 }}
            >
              {/* Header */}
              <View className="flex-row items-start justify-between">
                <View className="flex-1 flex-row items-center gap-3 pr-2">
                  <TickerAvatar symbol={result.symbol} size="md" />
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="font-display text-lg text-primary">{result.symbol}</Text>
                      <ExitGradeBadge
                        grade={result.grade}
                        haircutPct={result.headline.haircutPct}
                      />
                    </View>
                    <Text className="mt-0.5 font-sans text-xs text-secondary" numberOfLines={1}>
                      {result.name} · {formatTokenPriceUsd(result.priceUsd)}
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-center gap-1.5">
                  <Pressable
                    onPress={() => void handleShareVerdict()}
                    accessibilityLabel="Share Verdict"
                    className="h-8 w-8 items-center justify-center rounded-full border border-hairline-bright bg-surface-elevated active:scale-[0.94]"
                  >
                    <Share2 size={13} color={COLORS.primary} />
                  </Pressable>
                  <Pressable
                    onPress={handleReset}
                    accessibilityLabel="Reset Check"
                    className="h-8 w-8 items-center justify-center rounded-full border border-hairline-bright bg-surface-elevated active:scale-[0.94]"
                  >
                    <X size={14} color={COLORS.primary} />
                  </Pressable>
                </View>
              </View>

              <Text className="mt-3 font-sans text-xs text-secondary">
                {result.sampleData ? 'Sample market data · ' : ''}Grade reflects exit liquidity only.
              </Text>
              <View className="mt-4 rounded-2xl border border-hairline bg-surface-subtle p-4">
                <Text className="font-sans-bold text-[18px] text-primary tabular-nums">
                  Put in {formatUsd(result.headline.putInUsd, 0)} → get back ~
                  {formatUsd(result.headline.getBackUsd)}
                </Text>
                <Text className="mt-1 font-sans text-xs text-secondary">
                  {result.headline.source === 'jupiter'
                    ? 'Live Jupiter quote'
                    : 'Pool-depth estimate'}
                </Text>
              </View>

              {/* Ladder */}
              <View className="mt-3.5 rounded-2xl border border-hairline bg-surface-subtle p-3.5">
                <Text className="mb-2 font-sans-semibold text-xs text-secondary">
                  Exit ladder · modeled from pool depth
                </Text>
                <View className="gap-2">
                  {result.ladder.map((step) => (
                    <View
                      key={step.sizeUsd}
                      className="flex-row items-center justify-between"
                    >
                      <Text className="font-sans-medium text-xs text-secondary tabular-nums">
                        {formatUsd(step.sizeUsd, 0)} in
                      </Text>
                      <View className="flex-row items-center gap-2.5">
                        <Text className="font-sans-semibold text-xs text-primary tabular-nums">
                          {formatUsd(step.exitUsd)} back
                        </Text>
                        <ExitGradeBadge
                          grade={step.grade}
                          haircutPct={step.haircutPct}
                          compact
                        />
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              {/* Pool metadata */}
              <Text className="mt-3 font-sans text-xs text-secondary tabular-nums">
                Pool liquidity {formatUsd(result.liquidityUsd, 0)}
                {result.dex ? ` · ${result.dex}` : ''}
                {result.poolAgeHours !== null ? ` · ${result.poolAgeHours.toFixed(1)}h old` : ''}
              </Text>

              {/* Warnings */}
              {result.warnings.length > 0 ? (
                <View
                  className="mt-3 gap-1.5 rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: COLORS.crimsonSoft,
                    borderColor: COLORS.crimsonBorder,
                  }}
                >
                  {result.warnings.map((w) => (
                    <View key={w} className="flex-row items-center gap-2">
                      <AlertTriangle size={13} color={COLORS.crimson} />
                      <Text className="flex-1 font-sans-medium text-xs text-brand-crimson">
                        {w}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Actions */}
              <View className="mt-4 gap-2.5">
                <Pressable
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    openTradeSheet({
                      symbol: result.symbol,
                      mint: result.mint,
                      tokenSymbol: result.symbol,
                      decimals: result.decimals,
                      sampleData: result.sampleData,
                      side: 'BUY',
                    });
                  }}
                  className="flex-row items-center justify-center gap-1.5 rounded-full bg-brand-emerald py-3.5 active:scale-[0.97]"
                >
                  <ArrowDownLeft size={15} color={COLORS.canvas} strokeWidth={2.4} />
                  <Text className="font-display text-xs text-canvas">
                    Buy {result.symbol}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setAlertModalVisible(true);
                  }}
                  className="flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface-elevated py-3 active:scale-[0.97]"
                >
                  <Bell size={14} color={COLORS.primary} />
                  <Text className="font-sans-semibold text-xs text-primary">
                    Alert me if liquidity drains
                  </Text>
                </Pressable>
              </View>

              <CoinGeckoAttribution />
            </ScrollView>
          ) : (
            <View className="rounded-3xl border border-hairline-bright bg-surface p-4">
              <Pressable
                onPress={() => void handlePasteLink()}
                className="mb-3 flex-row items-center justify-center gap-2 rounded-full bg-brand-emerald py-3 active:scale-[0.97]"
              >
                <ClipboardPaste size={15} color={COLORS.canvas} />
                <Text className="font-display text-xs text-canvas">Paste link or address</Text>
              </Pressable>

              <View className="flex-row items-center gap-2 rounded-2xl border border-hairline bg-surface-subtle px-3 py-2">
                <Search size={14} color={COLORS.secondary} />
                <TextInput
                  value={manualInput}
                  onChangeText={setManualInput}
                  placeholder="DexScreener, Birdeye, Pump.fun, or mint..."
                  placeholderTextColor={COLORS.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="go"
                  onSubmitEditing={() => runCheck(manualInput)}
                  className="flex-1 font-sans text-xs text-primary"
                />
                <Pressable
                  onPress={() => runCheck(manualInput)}
                  className="rounded-full bg-surface-elevated px-3 py-1.5 active:scale-[0.95]"
                >
                  <Text className="font-sans-semibold text-xs text-primary">Check</Text>
                </Pressable>
              </View>

              {inputError || realityCheck.isError ? (
                <View
                  className="mt-3 flex-row items-center justify-between rounded-2xl border p-3"
                  style={{
                    backgroundColor: COLORS.crimsonSoft,
                    borderColor: COLORS.crimsonBorder,
                  }}
                >
                  <Text className="flex-1 pr-2 font-sans-medium text-xs text-brand-crimson">
                    {inputError ??
                      (realityCheck.error instanceof Error
                        ? realityCheck.error.message
                        : 'Could not check that token.')}
                  </Text>
                  <Pressable accessibilityLabel="Clear scanner error" onPress={handleReset} className="p-1">
                    <RefreshCw size={13} color={COLORS.crimson} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>

      <CreateAlertModal
        visible={alertModalVisible}
        initialSymbol={result?.symbol ?? 'NIKU'}
        initialToken={
          result
            ? {
                mint: result.mint,
                tokenSymbol: result.symbol,
                defaultTriggerType: 'LIQUIDITY_DRAIN_PCT',
              }
            : undefined
        }
        expoPushToken={expoPushToken}
        onClose={() => setAlertModalVisible(false)}
      />
    </SafeAreaView>
  );
}
