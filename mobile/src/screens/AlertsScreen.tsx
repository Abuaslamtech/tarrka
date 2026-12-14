import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Bell, Plus, Trash2, Wallet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { CreateAlertModal } from '@/components/CreateAlertModal';
import { SkeletonRow } from '@/components/SkeletonCard';
import { TickerAvatar } from '@/components/TickerAvatar';
import { COLORS } from '@/constants/colors';
import { useAlertsList, useDeleteAlert } from '@/hooks/useAlerts';
import { useMarketsFeed } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { PushNotice } from '@/components/PushNotice';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import { AlertDto, StockSummary } from '@/types/api';
import { formatSignedPct, formatUsd, truncateAddress } from '@/utils/format';

function describeAlert(alert: AlertDto): { badge: string; detail: string; toneColor: string } {
  if (alert.triggerType === 'EXIT_BELOW_USD') {
    return {
      badge: 'Exit floor',
      detail: `Real exit falls below ${formatUsd(alert.thresholdValue, 0)}`,
      toneColor: COLORS.crimson,
    };
  }
  if (alert.triggerType === 'EXIT_ABOVE_USD') {
    return {
      badge: 'Exit target',
      detail: `Real exit rises above ${formatUsd(alert.thresholdValue, 0)}`,
      toneColor: COLORS.emerald,
    };
  }
  if (alert.triggerType === 'LIQUIDITY_DRAIN_PCT') {
    return {
      badge: 'Liquidity drain',
      detail: `Pool liquidity drops ≥ ${alert.thresholdValue}%`,
      toneColor: COLORS.amber,
    };
  }
  const isBuy = alert.side === 'BUY';
  return {
    badge: isBuy ? 'Buy discount' : 'Sell premium',
    detail: `${isBuy ? 'Notify when ≤ ' : 'Notify when ≥ '}${
      alert.thresholdValue > 0 ? `+${alert.thresholdValue}` : alert.thresholdValue
    }%`,
    toneColor: isBuy ? COLORS.emerald : COLORS.crimson,
  };
}

export function AlertsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ symbol?: string }>();
  const { publicKey, networkMode, connect } = useMobileWalletSession();
  const { expoPushToken } = usePushNotifications();
  const {
    data: alertsData,
    isLoading: alertsLoading,
    isError: alertsError,
    error: alertsErrorValue,
    refetch: refetchAlerts,
  } = useAlertsList();
  const {
    data: marketsData,
    isLoading: marketsLoading,
    isError: marketsError,
    refetch: refetchMarkets,
  } = useMarketsFeed();
  const deleteMutation = useDeleteAlert();
  const openWalletSheet = useWalletSheetStore((s) => s.open);

  const [createVisible, setCreateVisible] = useState(false);
  const [preselectedSymbol, setPreselectedSymbol] = useState<string>('NVDA');
  const [prevParamSymbol, setPrevParamSymbol] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  const paramSymbol =
    typeof params.symbol === 'string' && params.symbol.length > 0
      ? params.symbol.toUpperCase()
      : null;
  if (paramSymbol && paramSymbol !== prevParamSymbol) {
    setPrevParamSymbol(paramSymbol);
    setPreselectedSymbol(paramSymbol);
    setCreateVisible(true);
  }

  const armedAlerts = alertsData?.alerts ?? [];
  const activeCount = armedAlerts.length;
  const limit = alertsData?.limit ?? 3;

  const liveStats = useMemo(() => {
    const stocks = marketsData?.stocks ?? [];
    const withSpread = stocks.filter(
      (s): s is StockSummary & { spreadPct: number } =>
        s.spreadPct !== null && Number.isFinite(s.spreadPct),
    );
    const discounts = withSpread.filter((s) => s.buyStatus === 'ON_SALE');
    const markups = withSpread.filter((s) => s.buyStatus === 'OVERPRICED');
    const sortedByAbs = [...withSpread].sort(
      (a, b) => Math.abs(b.spreadPct) - Math.abs(a.spreadPct),
    );
    const sharpest = [...discounts].sort((a, b) => a.spreadPct - b.spreadPct)[0] ?? sortedByAbs[0] ?? null;

    return {
      onSaleCount: discounts.length,
      markupCount: markups.length,
      sharpest,
      watchCandidates: sortedByAbs.slice(0, 6),
    };
  }, [marketsData?.stocks]);

  const handleOpenCreate = (symbol: string) => {
    void Haptics.selectionAsync();
    setWalletError(null);
    setPreselectedSymbol(symbol);
    setCreateVisible(true);
  };

  const handleHeroConnectOrArm = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWalletError(null);
    if (!publicKey) {
      const res = await connect();
      if (!res.ok) {
        setWalletError(res.error);
        return;
      }
    }
    setPreselectedSymbol(liveStats.sharpest?.symbol ?? 'NVDA');
    setCreateVisible(true);
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      {/* Clean Top Header */}
      <View className="mb-4 flex-row items-center justify-between">
        <View>
          <Text className="font-sans-bold text-[22px] tracking-tight text-primary">Alerts</Text>
          <Text className="font-sans text-[11px] text-secondary">
            {networkMode === 'devnet' ? 'Devnet' : 'Mainnet'}
            {marketsData?.sampleData ? ' · Sample prices' : marketsData?.stale ? ' · Cached prices' : ''}
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => handleOpenCreate(liveStats.sharpest?.symbol ?? 'NVDA')}
            accessibilityLabel="Arm Spread Alert"
            className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.95]"
          >
            <Plus size={16} color={COLORS.primary} />
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              openWalletSheet();
            }}
            className="flex-row items-center gap-2 rounded-full border border-hairline bg-surface px-3.5 py-2 active:scale-[0.97]"
          >
            <Wallet size={14} color={publicKey ? COLORS.emerald : COLORS.secondary} />
            <Text className="font-sans-medium text-[13px] text-primary">
              {publicKey ? truncateAddress(publicKey) : 'Wallet'}
            </Text>
            <View
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: networkMode === 'devnet' ? COLORS.accent : COLORS.emerald,
              }}
            />
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {!expoPushToken && <PushNotice />}
        <View className="relative mb-5 overflow-hidden rounded-3xl border border-hairline bg-surface p-5">
          <View pointerEvents="none" className="absolute inset-0">
            <Svg width="100%" height="100%" viewBox="0 0 360 160" preserveAspectRatio="none">
              <Defs>
                <RadialGradient id="radarHeroGlow" cx="10%" cy="0%" r="65%">
                  <Stop offset="0%" stopColor={COLORS.emerald} stopOpacity="0.09" />
                  <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="160" fill="url(#radarHeroGlow)" />
            </Svg>
          </View>

          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="font-sans-medium text-[12px] text-secondary">
                {publicKey ? '60s Parity Monitor' : 'Wallet-Signed Alerts'}
              </Text>
              <Text className="mt-1 font-sans-bold text-[24px] tracking-tight text-primary">
                {liveStats.sharpest ? (
                  <>
                    {liveStats.sharpest.primaryTokenSymbol}{' '}
                    <Text
                      className="font-sans-semibold"
                      style={{
                        color:
                          liveStats.sharpest.spreadPct <= -0.35
                            ? COLORS.emerald
                            : liveStats.sharpest.spreadPct >= 0.75
                              ? COLORS.crimson
                              : COLORS.primary,
                      }}
                    >
                      {formatSignedPct(liveStats.sharpest.spreadPct)}
                    </Text>
                  </>
                ) : (
                  'Scanning pools'
                )}
              </Text>
              <Text className="mt-1 font-sans text-[13px] text-secondary">
                {publicKey
                  ? 'Tap any pool below to arm instant alerts'
                  : 'Connect wallet for background spread alerts'}
              </Text>
            </View>

            <Pressable
              onPress={() => void handleHeroConnectOrArm()}
              className="flex-row items-center gap-1.5 rounded-full bg-brand-emerald px-4 py-2.5 active:scale-[0.96]"
            >
              {publicKey ? (
                <Plus size={14} color={COLORS.canvas} strokeWidth={2.5} />
              ) : (
                <Bell size={14} color={COLORS.canvas} strokeWidth={2.4} />
              )}
              <Text className="font-sans-semibold text-[13px] text-canvas">
                {publicKey ? 'Arm' : 'Connect'}
              </Text>
            </Pressable>
          </View>

          <View className="mt-5 h-[1px] w-full bg-hairline" />

          {/* 3-Metric Summary Row */}
          <View className="mt-4 flex-row justify-between">
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                router.navigate('/park');
              }}
              className="active:opacity-70"
            >
              <Text className="font-sans text-[12px] text-muted">On sale →</Text>
              <Text className="mt-1 font-sans-semibold text-[15px] text-brand-emerald tabular-nums">
                {liveStats.onSaleCount} {liveStats.onSaleCount === 1 ? 'pool' : 'pools'}
              </Text>
            </Pressable>
            <View className="items-center">
              <Text className="font-sans text-[12px] text-muted">Markup</Text>
              <Text className="mt-1 font-sans-semibold text-[15px] text-brand-crimson tabular-nums">
                {liveStats.markupCount} {liveStats.markupCount === 1 ? 'pool' : 'pools'}
              </Text>
            </View>
            <View className="items-end">
              <Text className="font-sans text-[12px] text-muted">Armed</Text>
              <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                {activeCount} / {alertsData?.isSeekerVerified ? '∞' : limit}
              </Text>
            </View>
          </View>
        </View>

        {/* Armed Triggers Section */}
        {walletError ? (
          <View
            className="mb-4 rounded-2xl border p-4"
            style={{
              backgroundColor: COLORS.crimsonSoft,
              borderColor: COLORS.crimsonBorder,
            }}
          >
            <Text className="font-sans-medium text-[13px] text-brand-crimson">{walletError}</Text>
          </View>
        ) : null}
        {publicKey && alertsLoading ? (
          <View className="mb-4">
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : publicKey && alertsError ? (
          <View className="mb-4 rounded-2xl border border-hairline bg-surface p-4">
            <Text className="font-sans-semibold text-[14px] text-primary">
              Alerts could not be loaded
            </Text>
            <Text className="mt-1 font-sans text-[12px] leading-4 text-secondary">
              {alertsErrorValue instanceof Error
                ? alertsErrorValue.message
                : 'Check your connection and retry.'}
            </Text>
            <Pressable
              onPress={() => void refetchAlerts()}
              className="mt-3 self-start rounded-full bg-brand-emerald px-4 py-2"
            >
              <Text className="font-sans-semibold text-[12px] text-canvas">Retry alerts</Text>
            </Pressable>
          </View>
        ) : publicKey && activeCount > 0 ? (
          <View className="mb-5">
            <Text className="mb-2 px-1 font-sans-semibold text-[16px] text-primary">
              Armed triggers ({activeCount})
            </Text>

            {armedAlerts.map((alert) => {
              const info = describeAlert(alert);
              const displaySym = alert.tokenSymbol || alert.symbol;
              return (
                <View
                  key={alert.id}
                  className="flex-row items-center justify-between rounded-2xl px-1 py-3.5"
                >
                  <View className="flex-row items-center gap-3.5">
                    <TickerAvatar symbol={displaySym} size="md" />
                    <View>
                      <View className="flex-row items-baseline gap-2">
                        <Text className="font-sans-semibold text-[15px] text-primary">
                          {displaySym}
                        </Text>
                        <Text
                          className="font-sans-medium text-[12px]"
                          style={{ color: info.toneColor }}
                        >
                          {info.badge}
                        </Text>
                      </View>
                      <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
                        {info.detail}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      void deleteMutation.mutateAsync(alert.id);
                    }}
                    accessibilityLabel={`Delete ${displaySym} alert`}
                    className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.94]"
                  >
                    <Trash2 size={15} color={COLORS.secondary} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* Live Spread Watchlist */}
        <Text className="mb-2 px-1 font-sans-semibold text-[16px] text-primary">
          Spread signals
        </Text>

        {marketsLoading ? (
          <View>
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : marketsError ? (
          <View className="rounded-2xl border border-hairline bg-surface p-4">
            <Text className="font-sans-semibold text-[14px] text-primary">
              Market signals are unavailable
            </Text>
            <Pressable
              onPress={() => void refetchMarkets()}
              className="mt-3 self-start rounded-full border border-hairline-bright px-4 py-2"
            >
              <Text className="font-sans-semibold text-[12px] text-primary">Retry markets</Text>
            </Pressable>
          </View>
        ) : liveStats.watchCandidates.length === 0 ? (
          <View className="rounded-2xl border border-hairline bg-surface p-4">
            <Text className="font-sans text-[12px] leading-4 text-secondary">
              No priced market signals are available right now.
            </Text>
          </View>
        ) : (
          liveStats.watchCandidates.map((stock) => {
            const isDiscount = stock.spreadPct <= -0.35;
            const isMarkup = stock.spreadPct >= 0.75;
            const toneColor = isDiscount
              ? COLORS.emerald
              : isMarkup
                ? COLORS.crimson
                : COLORS.secondary;
            const alreadyArmed = armedAlerts.some((a) => a.symbol === stock.symbol);

            return (
              <Pressable
                key={stock.symbol}
                onPress={() => handleOpenCreate(stock.symbol)}
                className="flex-row items-center justify-between rounded-2xl px-1 py-3.5 active:bg-surface"
              >
                <View className="flex-1 flex-row items-center gap-3.5 pr-3">
                  <TickerAvatar symbol={stock.symbol} size="md" />
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-[15px] text-primary">
                      {stock.symbol}
                    </Text>
                    <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
                      {formatUsd(stock.onchainPriceUsd)} ·{' '}
                      <Text className="font-sans-medium" style={{ color: toneColor }}>
                        {formatSignedPct(stock.spreadPct)}
                      </Text>
                    </Text>
                  </View>
                </View>

                <View
                  className="flex-row items-center gap-1.5 rounded-full border px-3.5 py-1.5"
                  style={{
                    backgroundColor: alreadyArmed ? COLORS.emeraldDeep : COLORS.surface,
                    borderColor: alreadyArmed ? COLORS.emeraldBorder : COLORS.hairline,
                  }}
                >
                  <Bell
                    size={12}
                    color={alreadyArmed ? COLORS.emerald : COLORS.secondary}
                  />
                  <Text
                    className="font-sans-medium text-[12px]"
                    style={{ color: alreadyArmed ? COLORS.emerald : COLORS.primary }}
                  >
                    {alreadyArmed ? 'Armed' : 'Watch'}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <CreateAlertModal
        visible={createVisible}
        initialSymbol={preselectedSymbol}
        expoPushToken={expoPushToken}
        onClose={() => setCreateVisible(false)}
      />
    </SafeAreaView>
  );
}
