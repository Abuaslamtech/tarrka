import { CameraView, useCameraPermissions } from 'expo-camera';
import { Camera, QrCode, Sparkles } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FairPriceBadge } from '@/components/FairPriceBadge';
import { COLORS } from '@/constants/colors';
import { useScanner } from '@/hooks/useScanner';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';

const SAMPLE_TRIGGERS = [
  { label: 'Scan Nvidia Box', brand: 'Nvidia' },
  { label: 'Scan Apple Receipt', brand: 'Apple' },
  { label: 'Scan Coca-Cola Can', brand: 'Coca-Cola' },
] as const;

export function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);

  const scannerMutation = useScanner();
  const openTradeSheet = useTradeSheetStore((s) => s.open);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!data || data === lastScannedCode || scannerMutation.isPending) {
      return;
    }
    setLastScannedCode(data);
    if (data.startsWith('http') || data.includes(' ')) {
      scannerMutation.mutate({ qrText: data });
    } else {
      scannerMutation.mutate({ barcode: data });
    }
  };

  const handleSnapBrandPhoto = async () => {
    if (!cameraRef.current || scannerMutation.isPending) return;
    const photo = await cameraRef.current.takePictureAsync({
      base64: true,
      quality: 0.4,
    });
    if (photo?.base64) {
      scannerMutation.mutate({ imageBase64: photo.base64 });
    }
  };

  const result = scannerMutation.data;

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <View className="mb-3">
          <Text className="text-2xl font-bold text-primary">Scan-to-Own</Text>
          <Text className="mt-1 text-xs text-secondary">
            Scan any product barcode, store receipt, or brand logo to inspect live tokenized stock spreads.
          </Text>
        </View>

        {/* Camera Viewfinder */}
        <View className="mb-4 h-64 overflow-hidden rounded-3xl border border-hairline bg-surface">
          {!permission ? (
            <View className="flex-1 items-center justify-center p-6">
              <Text className="text-xs text-secondary">Checking camera permissions...</Text>
            </View>
          ) : !permission.granted ? (
            <View className="flex-1 items-center justify-center p-6">
              <Camera size={28} color={COLORS.secondary} />
              <Text className="mt-3 text-center text-sm font-semibold text-primary">
                Camera access needed for live scanning
              </Text>
              <Text className="mt-1 text-center text-xs text-secondary">
                You can also use the sample scan triggers below.
              </Text>
              <Pressable
                onPress={() => void requestPermission()}
                className="mt-4 rounded-xl bg-brand-emerald px-4 py-2.5 active:scale-[0.98]"
              >
                <Text className="text-xs font-bold text-canvas">Enable Camera</Text>
              </Pressable>
            </View>
          ) : (
            <View className="flex-1">
              <CameraView
                ref={cameraRef}
                style={{ flex: 1 }}
                facing="back"
                onBarcodeScanned={handleBarcodeScanned}
              />
              <View className="absolute bottom-3 left-3 right-3 flex-row items-center justify-between rounded-2xl bg-black/70 px-3 py-2">
                <View className="flex-row items-center gap-1.5">
                  <QrCode size={14} color={COLORS.emerald} />
                  <Text className="text-[11px] font-medium text-primary">
                    Point at barcode or logo
                  </Text>
                </View>
                <Pressable
                  onPress={() => void handleSnapBrandPhoto()}
                  className="rounded-lg bg-brand-emerald px-3 py-1.5 active:scale-[0.97]"
                >
                  <Text className="text-[11px] font-bold text-canvas">Snap Brand</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Emulator / Judge Sample Scan Triggers */}
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
          Quick Demo Scans
        </Text>
        <View className="mb-4 flex-row flex-wrap gap-2">
          {SAMPLE_TRIGGERS.map((item) => (
            <Pressable
              key={item.brand}
              onPress={() => {
                setLastScannedCode(null);
                scannerMutation.mutate({ sampleBrand: item.brand });
              }}
              className="flex-row items-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 py-2 active:scale-[0.97]"
            >
              <Sparkles size={13} color={COLORS.accent} />
              <Text className="text-xs font-semibold text-primary">{item.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* 3-Tier Scan Result */}
        {scannerMutation.isPending ? (
          <View className="rounded-2xl border border-hairline bg-surface p-5">
            <Text className="text-xs font-medium text-secondary">
              Resolving brand &amp; live Solana Fair-Price spread...
            </Text>
          </View>
        ) : result ? (
          <View className="rounded-2xl border border-hairline bg-surface p-4">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                  {result.tier === 'DIRECT'
                    ? 'Direct Tokenized Match'
                    : result.tier === 'ETF_PROXY'
                      ? 'S&P 500 / Nasdaq ETF Proxy'
                      : 'Unlisted Brand'}
                </Text>
                <Text className="mt-1 text-lg font-bold text-primary">{result.detectedBrand}</Text>
              </View>
              {result.stockDetail ? (
                <FairPriceBadge
                  status={result.stockDetail.buyStatus}
                  spreadPct={result.stockDetail.spreadPct}
                />
              ) : null}
            </View>

            {result.proxyReason ? (
              <Text className="mt-2 text-xs leading-5 text-secondary">{result.proxyReason}</Text>
            ) : null}

            {result.stockDetail ? (
              <View className="mt-4 flex-row gap-3 border-t border-hairline pt-3">
                <Pressable
                  onPress={() =>
                    openTradeSheet({
                      symbol: result.stockDetail!.symbol,
                      side: 'BUY',
                    })
                  }
                  className="flex-1 items-center rounded-xl bg-brand-emerald py-3 active:scale-[0.98]"
                >
                  <Text className="text-xs font-bold text-canvas">
                    1-Tap Buy {result.stockDetail.primaryTokenSymbol}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    openTradeSheet({
                      symbol: result.stockDetail!.symbol,
                      side: 'SELL',
                    })
                  }
                  className="flex-1 items-center rounded-xl border border-hairline bg-surface-elevated py-3 active:scale-[0.98]"
                >
                  <Text className="text-xs font-bold text-primary">Sell</Text>
                </Pressable>
              </View>
            ) : (
              <Text className="mt-2 text-xs text-muted">
                This item is not mapped to a public US stock yet. Browse Markets to explore live tokenized equities.
              </Text>
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
