import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Camera,
  Flashlight,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { TarkkaMark } from '@/assets/icons/TarkkaMark';
import { ReticleFrame } from '@/assets/icons/ReticleFrame';
import { FairPriceBadge } from '@/components/FairPriceBadge';
import { TickerAvatar } from '@/components/TickerAvatar';
import { COLORS } from '@/constants/colors';
import { useScanner } from '@/hooks/useScanner';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { formatUsd } from '@/utils/format';

const SAMPLE_TRIGGERS = [
  { label: 'Nvidia Box', brand: 'Nvidia' },
  { label: 'Apple Receipt', brand: 'Apple' },
  { label: 'Coca-Cola Can', brand: 'Coca-Cola' },
] as const;

export function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [showDemos, setShowDemos] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const scannerMutation = useScanner();
  const openTradeSheet = useTradeSheetStore((s) => s.open);

  const reticleScale = useSharedValue(1);
  const sweepY = useSharedValue(0);
  const result = scannerMutation.data;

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

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!data || data === lastScannedCode || scannerMutation.isPending) {
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCaptureError(null);
    setLastScannedCode(data);
    if (data.startsWith('http') || data.includes(' ')) {
      scannerMutation.mutate({ qrText: data });
    } else {
      scannerMutation.mutate({ barcode: data });
    }
  };

  const handleSnapBrandPhoto = async () => {
    if (!cameraRef.current || scannerMutation.isPending) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setCaptureError(null);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.3,
      });
      if (!photo?.base64) {
        setCaptureError('Could not capture image frame. Try again.');
        return;
      }
      scannerMutation.mutate({ imageBase64: photo.base64 });
    } catch (error) {
      setCaptureError(error instanceof Error ? error.message : 'Camera capture failed.');
    }
  };

  const handleResetScan = () => {
    setLastScannedCode(null);
    setCaptureError(null);
    scannerMutation.reset();
  };

  const handleClose = () => {
    void Haptics.selectionAsync();
    setTorchOn(false);
    router.back();
  };

  const demoTrayVisible = showDemos || !permission?.granted;

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      <View className="relative flex-1 overflow-hidden bg-canvas">
        {/* Full-Bleed Camera Viewport */}
        {permission?.granted ? (
          <CameraView
            ref={cameraRef}
            style={{ flex: 1 }}
            facing="back"
            flash="off"
            animateShutter={false}
            enableTorch={torchOn}
            onBarcodeScanned={handleBarcodeScanned}
          />
        ) : (
          <View className="flex-1 items-center justify-center bg-canvas px-8 pb-32">
            <View className="h-20 w-20 items-center justify-center rounded-full border border-hairline-bright bg-surface">
              <TarkkaMark size={40} />
            </View>
            <Text className="mt-5 text-center font-display text-xl text-primary">
              {!permission ? 'Preparing Optics...' : 'Point. Scan. Own 24/7.'}
            </Text>
            <Text className="mt-2 text-center font-sans text-xs leading-5 text-secondary">
              Scan any barcode, receipt, or brand logo to inspect live Solana Fair-Price spreads and
              buy in one tap.
            </Text>
            {permission && !permission.granted ? (
              <Pressable
                onPress={() => void requestPermission()}
                className="mt-6 flex-row items-center gap-2 rounded-full bg-brand-emerald px-6 py-3.5 active:scale-[0.97]"
              >
                <Camera size={15} color={COLORS.canvas} />
                <Text className="font-display text-xs text-canvas">Enable Camera</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {/* Cinematic Top & Bottom Obsidian Scrims (Improves HUD legibility over any scene) */}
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

            <View pointerEvents="none" className="absolute bottom-0 left-0 right-0 h-56">
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="camBottomScrim" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={COLORS.canvas} stopOpacity="0" />
                    <Stop offset="55%" stopColor={COLORS.canvas} stopOpacity="0.72" />
                    <Stop offset="100%" stopColor={COLORS.canvas} stopOpacity="0.96" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#camBottomScrim)" />
              </Svg>
            </View>
          </>
        ) : null}

        {/* Minimal Top Camera HUD */}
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
                backgroundColor: scannerMutation.isPending ? COLORS.amber : COLORS.emerald,
              }}
            />
            <Text className="font-mono-bold text-[10px] uppercase tracking-wider text-primary">
              {scannerMutation.isPending
                ? 'RESOLVING POOL...'
                : result
                  ? 'TARGET LOCKED'
                  : 'SCAN-TO-OWN'}
            </Text>
          </View>

          {/* Balanced right spacer to keep status pill dead-center */}
          <View className="h-10 w-10" />
        </View>

        {/* Center Eclipse Reticle + Glowing Scan Beam */}
        {permission?.granted && !result ? (
          <View
            pointerEvents="none"
            className="absolute inset-0 items-center justify-center pb-28"
          >
            <Animated.View style={reticleStyle} className="relative items-center justify-center">
              <ReticleFrame size={236} locked={scannerMutation.isPending} />
              <View className="absolute inset-x-7 top-7 h-[180px] overflow-hidden">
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

            <Text className="mt-5 font-mono text-[10px] uppercase tracking-wider text-secondary">
              Auto-scans barcodes · Tap shutter for logos
            </Text>
          </View>
        ) : null}

        {/* Bottom Optics Control Deck / Result Sheet */}
        <View className="absolute bottom-0 left-0 right-0 px-5 pb-6">
          {scannerMutation.isPending ? (
            <View
              className="flex-row items-center gap-3 rounded-3xl border border-hairline-bright p-4"
              style={{ backgroundColor: COLORS.dockGlass }}
            >
              <ActivityIndicator size="small" color={COLORS.emerald} />
              <View className="flex-1">
                <Text className="font-display-semibold text-sm text-primary">
                  Identifying Brand &amp; Pool Spread
                </Text>
                <Text className="mt-0.5 font-sans text-xs text-secondary">
                  Checking Solana RWA liquidity &amp; Wall St parity...
                </Text>
              </View>
            </View>
          ) : captureError || scannerMutation.isError ? (
            <View className="overflow-hidden rounded-3xl border border-hairline-bright bg-surface p-4">
              <View className="flex-row items-start justify-between">
                <View className="flex-1 pr-2">
                  <Text className="font-mono text-[10px] uppercase tracking-wider text-brand-crimson">
                    Scan Failed
                  </Text>
                  <Text className="mt-1 font-sans text-xs leading-5 text-secondary">
                    {captureError ??
                      (scannerMutation.error instanceof Error
                        ? scannerMutation.error.message
                        : 'Unable to identify item. Check API connection and try again.')}
                  </Text>
                </View>
                <Pressable
                  onPress={handleResetScan}
                  className="h-8 w-8 items-center justify-center rounded-full border border-hairline-bright bg-surface-elevated active:scale-[0.94]"
                >
                  <X size={14} color={COLORS.primary} />
                </Pressable>
              </View>
              <Pressable
                onPress={handleResetScan}
                className="mt-3 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface-elevated py-3 active:scale-[0.98]"
              >
                <RefreshCw size={13} color={COLORS.primary} />
                <Text className="font-sans-semibold text-xs text-primary">Try Again</Text>
              </Pressable>
            </View>
          ) : result ? (
            <View
              className="overflow-hidden rounded-3xl border border-hairline-bright bg-surface p-4"
            >
              <View className="flex-row items-start justify-between">
                <View className="flex-1 flex-row items-center gap-3 pr-2">
                  {result.stockDetail ? (
                    <TickerAvatar
                      symbol={result.stockDetail.symbol}
                      category={result.stockDetail.category}
                      size="md"
                    />
                  ) : (
                    <TarkkaMark size={32} />
                  )}
                  <View className="flex-1">
                    <Text className="font-mono text-[10px] uppercase tracking-wider text-brand-emerald">
                      {result.tier === 'DIRECT'
                        ? 'Direct Tokenized Match'
                        : result.tier === 'ETF_PROXY'
                          ? 'S&P 500 / Nasdaq ETF Proxy'
                          : 'Unlisted Brand'}
                    </Text>
                    <Text className="mt-0.5 font-display text-lg text-primary">
                      {result.detectedBrand}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={handleResetScan}
                  className="h-8 w-8 items-center justify-center rounded-full border border-hairline-bright bg-surface-elevated active:scale-[0.94]"
                >
                  <X size={14} color={COLORS.primary} />
                </Pressable>
              </View>

              {result.proxyReason ? (
                <Text className="mt-2 font-sans text-xs leading-5 text-secondary">
                  {result.proxyReason}
                </Text>
              ) : null}

              {result.stockDetail ? (
                <>
                  <Pressable
                    onPress={() => {
                      const sym = result.stockDetail!.symbol;
                      router.back();
                      router.push({ pathname: '/stock/[symbol]', params: { symbol: sym } });
                    }}
                    className="mt-3.5 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface-subtle p-3.5 active:scale-[0.99]"
                  >
                    <View>
                      <Text className="font-mono text-[10px] uppercase tracking-wider text-muted">
                        {result.stockDetail.primaryTokenSymbol} Live Pool
                      </Text>
                      <Text className="mt-0.5 font-mono-bold text-xl text-primary tabular-nums">
                        {formatUsd(result.stockDetail.onchainPriceUsd)}
                      </Text>
                    </View>
                    <View className="items-end gap-1.5">
                      <FairPriceBadge
                        status={result.stockDetail.buyStatus}
                        spreadPct={result.stockDetail.spreadPct}
                      />
                      <View className="flex-row items-center gap-0.5">
                        <Text className="font-mono text-[10px] text-secondary">Inspect chart</Text>
                        <ArrowUpRight size={11} color={COLORS.secondary} />
                      </View>
                    </View>
                  </Pressable>

                  <View className="mt-3.5 flex-row gap-2.5">
                    <Pressable
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        openTradeSheet({
                          symbol: result.stockDetail!.symbol,
                          side: 'BUY',
                        });
                      }}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-brand-emerald py-3.5 active:scale-[0.97]"
                    >
                      <ArrowDownLeft size={14} color={COLORS.canvas} strokeWidth={2.4} />
                      <Text className="font-display text-xs text-canvas">
                        Buy {result.stockDetail.primaryTokenSymbol}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        openTradeSheet({
                          symbol: result.stockDetail!.symbol,
                          side: 'SELL',
                        });
                      }}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface-elevated py-3.5 active:scale-[0.97]"
                    >
                      <ArrowUpRight size={14} color={COLORS.primary} strokeWidth={2.2} />
                      <Text className="font-display text-xs text-primary">
                        Sell {result.stockDetail.primaryTokenSymbol}
                      </Text>
                    </Pressable>
                  </View>
                </>
              ) : (
                <View className="mt-3">
                  <Text className="font-sans text-xs leading-5 text-secondary">
                    This item is not mapped to a public US stock yet. Try another brand or browse
                    live tokenized equities in Markets.
                  </Text>
                  <Pressable
                    onPress={handleResetScan}
                    className="mt-3 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface-elevated py-3 active:scale-[0.98]"
                  >
                    <RefreshCw size={13} color={COLORS.primary} />
                    <Text className="font-sans-semibold text-xs text-primary">Scan Another</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : (
            <View className="gap-4">
              {/* Collapsible Demo Tray (clean pill strip above shutter when toggled) */}
              {demoTrayVisible ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingHorizontal: 4 }}
                >
                  {SAMPLE_TRIGGERS.map((item) => (
                    <Pressable
                      key={item.brand}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setLastScannedCode(null);
                        scannerMutation.mutate({ sampleBrand: item.brand });
                      }}
                      className="flex-row items-center gap-1.5 rounded-full border border-hairline-bright px-3.5 py-2 active:scale-[0.96]"
                      style={{ backgroundColor: COLORS.dockGlass }}
                    >
                      <Sparkles size={11} color={COLORS.emerald} />
                      <Text className="font-mono text-[11px] text-primary">{item.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}

              {/* Symmetrical Camera Control Dock: [Torch] · [Tactile Dual-Ring Shutter] · [Demo] */}
              {permission?.granted ? (
                <View className="flex-row items-center justify-around px-4">
                  {/* Torch / Flashlight Toggle */}
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setTorchOn((prev) => !prev);
                    }}
                    accessibilityLabel="Toggle Flashlight"
                    className="h-12 w-12 items-center justify-center rounded-full border active:scale-[0.94]"
                    style={{
                      backgroundColor: torchOn ? COLORS.emeraldSoft : COLORS.dockGlass,
                      borderColor: torchOn ? COLORS.emeraldBorder : COLORS.hairlineBright,
                    }}
                  >
                    <Flashlight
                      size={18}
                      color={torchOn ? COLORS.emerald : COLORS.primary}
                    />
                  </Pressable>

                  {/* Tactile Dual-Ring Circular Shutter */}
                  <Pressable
                    onPress={() => void handleSnapBrandPhoto()}
                    accessibilityLabel="Capture Brand Logo"
                    className="h-[74px] w-[74px] items-center justify-center rounded-full border-2 active:scale-[0.92]"
                    style={{
                      borderColor: COLORS.primary,
                      backgroundColor: COLORS.overlayGlass,
                    }}
                  >
                    <View
                      className="h-[58px] w-[58px] items-center justify-center rounded-full"
                      style={{ backgroundColor: COLORS.emerald }}
                    >
                      <Camera size={22} color={COLORS.canvas} strokeWidth={2.2} />
                    </View>
                  </Pressable>

                  {/* Demo Quick-Triggers Toggle */}
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setShowDemos((prev) => !prev);
                    }}
                    accessibilityLabel="Toggle Demo Scans"
                    className="h-12 w-12 items-center justify-center rounded-full border active:scale-[0.94]"
                    style={{
                      backgroundColor: showDemos ? COLORS.emeraldSoft : COLORS.dockGlass,
                      borderColor: showDemos ? COLORS.emeraldBorder : COLORS.hairlineBright,
                    }}
                  >
                    <Sparkles
                      size={18}
                      color={showDemos ? COLORS.emerald : COLORS.primary}
                    />
                  </Pressable>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}
