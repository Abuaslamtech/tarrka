import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Bell, ChevronRight, History, ShieldCheck, Wallet } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { TarkkaMark } from '@/assets/icons/TarkkaMark';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { CreateAlertModal } from '@/components/CreateAlertModal';
import { ExitGradeBadge } from '@/components/ExitGradeBadge';
import { SkeletonCard, SkeletonRow } from '@/components/SkeletonCard';
import { TickerAvatar } from '@/components/TickerAvatar';
import { TiltGuardCard } from '@/components/TiltGuardCard';
import { TransactionRow } from '@/components/TransactionRow';
import { COLORS } from '@/constants/colors';
import { useMarketsFeed } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePortfolio, valueDevnetPositions } from '@/hooks/usePortfolio';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useTiltGuardStore } from '@/store/useTiltGuardStore';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import { PortfolioHoldingItem } from '@/types/api';
import {
  formatSignedPct,
  formatSignedUsd,
  formatUsd,
  splitUsdParts,
  truncateAddress,
} from '@/utils/format';

type HoldingFilter = 'ALL' | 'TOKENS' | 'PARKED' | 'POSITIONS';

const DEEP_MINTS = new Set<string>([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  'So11111111111111111111111111111111111111112',
]);

export function PortfolioScreen() {
  const router = useRouter();
  const { publicKey, networkMode } = useMobileWalletSession();
  const { expoPushToken } = usePushNotifications();
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const demoPreview = useWalletSheetStore((s) => s.demoPreview);
  const openWalletSheet = useWalletSheetStore((s) => s.open);
  const syncRealizedPnl = useTiltGuardStore((s) => s.syncRealizedPnl);

  const [filter, setFilter] = useState<HoldingFilter>('ALL');
  const [alertTarget, setAlertTarget] = useState<PortfolioHoldingItem | null>(null);

  const isDevnetSandbox = networkMode === 'devnet' && !demoPreview;

  const { portfolioQuery, devnetTradesQuery } = usePortfolio(demoPreview);
  const { data: marketsData } = useMarketsFeed();
  const portfolio = portfolioQuery.data;

  useEffect(() => {
    if (
      portfolio?.pnlDataStatus === 'provider_summary' &&
      Number.isFinite(portfolio.realizedPnlUsd)
    ) {
      syncRealizedPnl(portfolio.realizedPnlUsd);
    }
  }, [portfolio, syncRealizedPnl]);

  const devnetTrades = useMemo(
    () => devnetTradesQuery.data?.trades ?? [],
    [devnetTradesQuery.data?.trades],
  );
  const devnetPositions = useMemo(
    () => (networkMode === 'devnet' ? (devnetTradesQuery.data?.positions ?? []) : []),
    [networkMode, devnetTradesQuery.data?.positions],
  );

  const devnetValuation = useMemo(
    () => valueDevnetPositions(devnetPositions, marketsData?.stocks ?? []),
    [devnetPositions, marketsData?.stocks],
  );

  const activeTotalPnlPositive = isDevnetSandbox
    ? devnetValuation.totalUnrealizedPnlUsd >= 0
    : (portfolio?.totalPnlUsd ?? 0) >= 0;

  const equities = useMemo(() => portfolio?.tokenizedStocks ?? [], [portfolio?.tokenizedStocks]);
  const crypto = useMemo(() => portfolio?.crypto ?? [], [portfolio?.crypto]);

  const paperTotalUsd = portfolio?.paperTotalUsd ?? portfolio?.totalUsd ?? 0;
  const trueExitTotalUsd = portfolio?.trueExitTotalUsd ?? portfolio?.totalUsd ?? 0;
  const illusionGapUsd = portfolio?.illusionGapUsd ?? 0;
  const illusionGapPct =
    paperTotalUsd > 0 ? Math.round((illusionGapUsd / paperTotalUsd) * 100) : 0;

  const sellTarget = useMemo(() => {
    const candidates = crypto.filter(
      (c) =>
        !DEEP_MINTS.has(c.mint) &&
        (c.exitGrade === 'HEALTHY' || c.exitGrade === 'CAUTION') &&
        c.trueExitUsd > 0,
    );
    if (candidates.length === 0) return null;
    return [...candidates].sort((a, b) => b.trueExitUsd - a.trueExitUsd)[0];
  }, [crypto]);

  const filterTabs = useMemo(() => {
    if (isDevnetSandbox) {
      return [
        { key: 'ALL' as const, label: 'All' },
        {
          key: 'POSITIONS' as const,
          label: 'Positions',
          count: devnetValuation.valuedPositions.length,
        },
      ];
    }

    return [
      { key: 'ALL' as const, label: 'All' },
      { key: 'TOKENS' as const, label: 'Tokens', count: crypto.length },
      { key: 'PARKED' as const, label: 'Parked', count: equities.length },
    ];
  }, [isDevnetSandbox, devnetValuation.valuedPositions.length, crypto.length, equities.length]);

  const effectiveFilter = filterTabs.some((t) => t.key === filter) ? filter : 'ALL';

  const showEquities =
    !isDevnetSandbox && (effectiveFilter === 'ALL' || effectiveFilter === 'PARKED');
  const showCrypto =
    !isDevnetSandbox && (effectiveFilter === 'ALL' || effectiveFilter === 'TOKENS');
  const showDevnetPositions =
    isDevnetSandbox && (effectiveFilter === 'ALL' || effectiveFilter === 'POSITIONS');
  const showRecentActivity = effectiveFilter === 'ALL' && devnetTrades.length > 0;

  const visibleCount =
    (showEquities ? equities.length : 0) +
    (showCrypto ? crypto.length : 0) +
    (showDevnetPositions ? devnetValuation.valuedPositions.length : 0) +
    (showRecentActivity ? devnetTrades.length : 0);

  const statusLabel = demoPreview || portfolio?.sampleData
    ? 'Demo sample'
    : isDevnetSandbox
      ? 'Devnet test · $0 gas'
      : 'Mainnet wallet';

  const statusDotColor = demoPreview
    ? COLORS.accent
    : isDevnetSandbox
      ? COLORS.accent
      : COLORS.emerald;

  const devnetBalanceParts = splitUsdParts(devnetValuation.totalValueUsd);
  const trueExitParts = splitUsdParts(trueExitTotalUsd);

  const previewSale = (percent: 25 | 50) => {
    if (!sellTarget) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    openTradeSheet({
      symbol: sellTarget.symbol,
      mint: sellTarget.mint,
      tokenSymbol: sellTarget.symbol,
      decimals: sellTarget.decimals,
      holdingAmount: sellTarget.amount,
      sampleData: portfolio?.sampleData,
      side: 'SELL',
      presetPercent: percent,
    });
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      {/* Clean Top Header */}
      <View className="mb-4 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2.5">
          <TarkkaMark size={26} />
          <View>
            <Text className="font-sans-bold text-[22px] leading-6 tracking-tight text-primary">
              Tarkka
            </Text>
            <Text className="font-sans text-[11px] text-secondary">Know your true exit</Text>
          </View>
        </View>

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
          <Text
            className="font-mono-bold text-[9px]"
            style={{ color: networkMode === 'devnet' ? COLORS.accent : COLORS.emerald }}
          >
            {networkMode === 'devnet' ? 'DEVNET' : 'MAINNET'}
          </Text>
          <View className="h-2 w-2 rounded-full" style={{ backgroundColor: statusDotColor }} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={portfolioQuery.isRefetching}
            onRefresh={() => {
              void portfolioQuery.refetch();
              void devnetTradesQuery.refetch();
            }}
            tintColor={COLORS.emerald}
          />
        }
      >
        {/* Hero Card */}
        {isDevnetSandbox ? (
          <View className="relative mb-5 overflow-hidden rounded-3xl border border-hairline bg-surface p-5">
            <View pointerEvents="none" className="absolute inset-0">
              <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
                <Defs>
                  <RadialGradient id="devnetGlow" cx="92%" cy="6%" r="65%">
                    <Stop
                      offset="0%"
                      stopColor={activeTotalPnlPositive ? COLORS.emerald : COLORS.crimson}
                      stopOpacity="0.10"
                    />
                    <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="360" height="220" fill="url(#devnetGlow)" />
              </Svg>
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="font-sans-medium text-[12px] tracking-wide text-secondary">
                DEVNET BALANCE
              </Text>
              <Pressable
                onPress={openWalletSheet}
                className="flex-row items-center gap-1.5 rounded-full bg-surface-elevated px-2.5 py-1 active:opacity-75"
              >
                <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: statusDotColor }} />
                <Text className="font-sans-medium text-[12px] text-secondary">{statusLabel}</Text>
              </Pressable>
            </View>

            <Text className="mt-2 font-sans-bold text-[42px] leading-[48px] tracking-tight text-primary tabular-nums">
              {devnetBalanceParts.whole}
              <Text className="text-secondary">{devnetBalanceParts.fraction}</Text>
            </Text>

            <View className="mt-1.5 flex-row items-center gap-2">
              <Text
                className="font-sans-semibold text-[14px] tabular-nums"
                style={{
                  color: activeTotalPnlPositive ? COLORS.emerald : COLORS.crimson,
                }}
              >
                {formatSignedUsd(devnetValuation.totalUnrealizedPnlUsd)}
                {devnetValuation.totalUnrealizedPnlPct !== null
                  ? ` (${formatSignedPct(devnetValuation.totalUnrealizedPnlPct)})`
                  : ''}
              </Text>
              <Text className="font-sans text-[13px] text-muted">Unrealized</Text>
            </View>

            <View className="mt-4 flex-row gap-2">
              <Pressable
                onPress={openWalletSheet}
                className="flex-1 items-center rounded-full border border-hairline-bright bg-surface-elevated py-2.5 active:scale-[0.97]"
              >
                <Text className="font-sans-semibold text-[12px] text-primary">
                  Wallet &amp; demo options
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/scan')}
                className="flex-1 items-center rounded-full bg-brand-emerald py-2.5 active:scale-[0.97]"
              >
                <Text className="font-sans-semibold text-[12px] text-canvas">
                  Check a Token
                </Text>
              </Pressable>
            </View>
          </View>
        ) : portfolioQuery.isLoading ? (
          <View>
            <SkeletonCard />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : portfolioQuery.isError && !portfolio ? (
          <View className="mb-5 rounded-3xl border border-hairline bg-surface p-5">
            <Text className="font-sans-semibold text-[16px] text-primary">
              Portfolio data could not be loaded
            </Text>
            <Text className="mt-1.5 font-sans text-[13px] leading-5 text-secondary">
              {portfolioQuery.error instanceof Error
                ? portfolioQuery.error.message
                : 'Check your connection and try again.'}
            </Text>
            <Pressable
              onPress={() => void portfolioQuery.refetch()}
              className="mt-4 self-start rounded-full bg-brand-emerald px-5 py-2.5"
            >
              <Text className="font-sans-semibold text-[13px] text-canvas">Retry portfolio</Text>
            </Pressable>
          </View>
        ) : portfolio ? (
          <View className="relative mb-5 overflow-hidden rounded-3xl border border-hairline bg-surface p-5">
            <View pointerEvents="none" className="absolute inset-0">
              <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
                <Defs>
                  <RadialGradient id="portfolioGlow" cx="92%" cy="6%" r="65%">
                    <Stop
                      offset="0%"
                      stopColor={illusionGapUsd > 100 ? COLORS.crimson : COLORS.emerald}
                      stopOpacity="0.12"
                    />
                    <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="360" height="220" fill="url(#portfolioGlow)" />
              </Svg>
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="font-sans-medium text-[12px] tracking-wide text-secondary">
                ESTIMATED EXIT VALUE
              </Text>
              <View className="flex-row items-center gap-1.5 rounded-full bg-surface-elevated px-2.5 py-1">
                <ShieldCheck
                  size={12}
                  color={portfolio.isSeekerVerified ? COLORS.emerald : COLORS.secondary}
                />
                <Text
                  className="font-sans-medium text-[12px]"
                  style={{
                    color: portfolio.isSeekerVerified ? COLORS.emerald : COLORS.secondary,
                  }}
                >
                  {portfolio.isSeekerVerified && !portfolio.sampleData ? 'Seeker Pro' : statusLabel}
                </Text>
              </View>
            </View>

            <Text className="mt-2 font-sans text-[13px] text-secondary tabular-nums">
              Paper value {formatUsd(paperTotalUsd)}
            </Text>
            <Text className="mt-1 font-sans text-[11px] leading-4 text-muted">
              Modeled from pool depth. Refresh a position quote before signing.
              {portfolio.stale ? ' Some market data may be stale.' : ''}
            </Text>

            <Text className="mt-1 font-sans-bold text-[42px] leading-[48px] tracking-tight text-primary tabular-nums">
              {trueExitParts.whole}
              <Text className="text-secondary">{trueExitParts.fraction}</Text>
            </Text>

            <View className="mt-1.5 flex-row items-center gap-2">
              <Text
                className="font-sans-semibold text-[14px] tabular-nums"
                style={{ color: illusionGapUsd > 0 ? COLORS.crimson : COLORS.emerald }}
              >
                Difference vs. paper value −{formatUsd(illusionGapUsd)} (−{illusionGapPct}%)
              </Text>
            </View>

            {sellTarget ? (
              <View className="mt-4 flex-row gap-2.5">
                <Pressable
                  onPress={() => previewSale(25)}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface-elevated py-2.5 active:scale-[0.97]"
                >
                  <Text className="font-sans-semibold text-[12px] text-primary">
                    Sell 25% of {sellTarget.symbol}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => previewSale(50)}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-brand-emerald py-2.5 active:scale-[0.97]"
                >
                  <Text className="font-sans-semibold text-[12px] text-canvas">
                    Sell 50% of {sellTarget.symbol}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View className="mt-5 h-[1px] w-full bg-hairline" />

            <View className="mt-4 flex-row justify-between">
              <View>
                <Text className="font-sans text-[12px] text-muted">
                  {portfolio.pnlDataStatus === 'sample'
                    ? 'Realized · sample'
                    : portfolio.pnlDataStatus === 'unavailable'
                      ? 'Realized · unavailable'
                      : 'Realized · provider summary'}
                </Text>
                <Text
                  className="mt-1 font-sans-semibold text-[15px] tabular-nums"
                  style={{
                    color: portfolio.realizedPnlUsd >= 0 ? COLORS.emerald : COLORS.crimson,
                  }}
                >
                  {portfolio.pnlDataStatus === 'unavailable'
                    ? '—'
                    : formatSignedUsd(portfolio.realizedPnlUsd)}
                </Text>
              </View>
              <View className="items-center">
                <Text className="font-sans text-[12px] text-muted">Tokens</Text>
                <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                  {crypto.length}
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-sans text-[12px] text-muted">Parked</Text>
                <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                  {equities.length} stocks
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View className="mb-5 rounded-3xl border border-hairline bg-surface p-5">
            <Text className="font-sans-bold text-[20px] tracking-tight text-primary">
              See what you can actually cash out
            </Text>
            <Text className="mt-1.5 font-sans text-[14px] leading-5 text-secondary">
              Connect a Solana wallet or choose the labeled demo preview to see estimated exits.
            </Text>
            <Pressable
              onPress={openWalletSheet}
              className="mt-4 self-start rounded-full bg-brand-emerald px-5 py-2.5 active:scale-[0.97]"
            >
              <Text className="font-sans-semibold text-[14px] text-canvas">
                Connect wallet or view demo
              </Text>
            </Pressable>
          </View>
        )}

        {/* Action Card for Transaction History */}
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            router.push('/transactions');
          }}
          className="mb-5 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface px-4 py-4 active:scale-[0.98]"
        >
          <View className="flex-row items-center gap-3.5">
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: COLORS.surfaceElevated }}
            >
              <History size={18} color={COLORS.emerald} />
            </View>
            <View>
              <Text className="font-sans-semibold text-[15px] text-primary">
                Transaction history
              </Text>
              <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
                {devnetTrades.length}{' '}
                {devnetTrades.length === 1 ? 'Tarkka order recorded' : 'Tarkka orders recorded'}
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={COLORS.secondary} />
        </Pressable>

        {/* Filter Pills */}
        <View className="mb-3.5 flex-row gap-2">
          {filterTabs.map((tab) => {
            const active = effectiveFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setFilter(tab.key);
                }}
                className="rounded-full border px-4 py-2"
                style={{
                  backgroundColor: active ? COLORS.surfaceElevated : COLORS.transparent,
                  borderColor: active ? COLORS.hairlineBright : COLORS.hairline,
                }}
              >
                <Text
                  className="font-sans-medium text-[13px]"
                  style={{ color: active ? COLORS.primary : COLORS.secondary }}
                >
                  {tab.label}
                  {typeof tab.count === 'number' && tab.count > 0 ? (
                    <Text
                      className="font-sans-semibold"
                      style={{
                        color: tab.key === 'PARKED' ? COLORS.emerald : COLORS.secondary,
                      }}
                    >
                      {' '}
                      {tab.count}
                    </Text>
                  ) : null}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Holdings List */}
        {!portfolioQuery.isLoading && visibleCount === 0 ? (
          <View className="mb-4 rounded-2xl border border-hairline bg-surface p-5">
            <Text className="font-sans text-[14px] leading-5 text-secondary">
              {isDevnetSandbox
                ? 'No Devnet test positions yet. Open Wallet to switch networks or preview sample holdings.'
                : 'No holdings in this view yet. Connect a wallet or open Wallet to preview sample holdings.'}
            </Text>
          </View>
        ) : (
          <View className="mb-4">
            {/* Crypto holdings with modeled exit impact */}
            {showCrypto
              ? crypto.map((coin) => {
                  const isDeep = DEEP_MINTS.has(coin.mint);
                  return (
                    <Pressable
                      key={coin.mint}
                      onPress={() => {
                        if (isDeep) return;
                        void Haptics.selectionAsync();
                        openTradeSheet({
                          symbol: coin.symbol,
                          mint: coin.mint,
                          tokenSymbol: coin.symbol,
                          decimals: coin.decimals,
                          holdingAmount: coin.amount,
                          sampleData: portfolio?.sampleData,
                          side: 'SELL',
                        });
                      }}
                      className="flex-row items-center justify-between rounded-2xl px-1 py-3.5 active:bg-surface"
                    >
                      <View className="flex-1 flex-row items-center gap-3 pr-2">
                        <TickerAvatar symbol={coin.symbol} size="md" />
                        <View className="flex-1">
                          <View className="flex-row items-center gap-2">
                            <Text className="font-sans-semibold text-[15px] text-primary">
                              {coin.symbol}
                            </Text>
                            <ExitGradeBadge
                              grade={coin.exitGrade}
                              haircutPct={coin.haircutPct}
                              compact
                            />
                          </View>
                          <Text className="mt-0.5 font-sans text-[12px] text-secondary tabular-nums">
                            {coin.amount >= 1000
                              ? `${Math.round(coin.amount).toLocaleString('en-US')}`
                              : coin.amount.toFixed(3)}{' '}
                            · Paper {formatUsd(coin.paperValueUsd)}
                          </Text>
                        </View>
                      </View>

                      <View className="flex-row items-center gap-2">
                        <View className="items-end">
                          <Text className="font-sans-semibold text-[15px] text-primary tabular-nums">
                            {formatUsd(coin.trueExitUsd)}
                          </Text>
                          <Text className="mt-0.5 font-sans text-[11px] text-muted">
                            {isDeep ? 'Deep liquidity' : 'Exit estimate'}
                          </Text>
                        </View>

                        {!isDeep ? (
                          <Pressable
                            onPress={(e) => {
                              e.stopPropagation();
                              void Haptics.selectionAsync();
                              setAlertTarget(coin);
                            }}
                            accessibilityLabel={`Alert for ${coin.symbol}`}
                            className="h-8 w-8 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.94]"
                          >
                            <Bell size={13} color={COLORS.secondary} />
                          </Pressable>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })
              : null}

            {/* Parked in Stocks */}
            {showEquities && equities.length > 0 ? (
              <View className="mt-3">
                <Text className="mb-1.5 px-1 font-sans-semibold text-[15px] text-primary">
                  Parked in stocks
                </Text>
                {equities.map((stock) => {
                  const baseSymbol = stock.symbol.replace(/(X|ON)$/i, '');
                  const changeColor =
                    stock.priceChange24hPct === null
                      ? COLORS.muted
                      : stock.priceChange24hPct >= 0
                        ? COLORS.emerald
                        : COLORS.crimson;

                  return (
                    <Pressable
                      key={stock.mint}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        router.push({ pathname: '/stock/[symbol]', params: { symbol: baseSymbol } });
                      }}
                      className="flex-row items-center justify-between rounded-2xl px-1 py-3.5 active:bg-surface"
                    >
                      <View className="flex-1 flex-row items-center gap-3.5 pr-3">
                        <TickerAvatar symbol={baseSymbol} size="md" />
                        <View className="flex-1">
                          <Text className="font-sans-semibold text-[15px] text-primary">
                            {baseSymbol}
                          </Text>
                          <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
                            {stock.amount.toFixed(2)} {stock.symbol} · {formatUsd(stock.priceUsd)}
                          </Text>
                        </View>
                      </View>

                      <View className="items-end">
                        <Text className="font-sans-semibold text-[15px] text-primary tabular-nums">
                          {formatUsd(stock.valueUsd)}
                        </Text>
                        {stock.priceChange24hPct !== null ? (
                          <Text
                            className="mt-0.5 font-sans-medium text-[13px] tabular-nums"
                            style={{ color: changeColor }}
                          >
                            {formatSignedPct(stock.priceChange24hPct)}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Devnet Valued Positions */}
            {showDevnetPositions && devnetValuation.valuedPositions.length > 0 ? (
              <View className="mb-4">
                {effectiveFilter === 'ALL' ? (
                  <Text className="mb-2 mt-1 px-1 font-sans-semibold text-[15px] text-primary">
                    Open positions
                  </Text>
                ) : null}
                {devnetValuation.valuedPositions.map((pos) => {
                  const pnlPositive = (pos.unrealizedPnlUsd ?? 0) >= 0;
                  const pnlColor =
                    pos.unrealizedPnlUsd === null
                      ? COLORS.muted
                      : pnlPositive
                        ? COLORS.emerald
                        : COLORS.crimson;

                  return (
                    <Pressable
                      key={pos.symbol}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        openTradeSheet({ symbol: pos.symbol, side: 'SELL' });
                      }}
                      className="flex-row items-center justify-between rounded-2xl px-1 py-3.5 active:bg-surface"
                    >
                      <View className="flex-1 flex-row items-center gap-3.5 pr-3">
                        <TickerAvatar symbol={pos.symbol} size="md" />
                        <View className="flex-1">
                          <Text className="font-sans-semibold text-[15px] text-primary">
                            {pos.tokenSymbol}
                          </Text>
                          <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
                            {pos.netQuantity.toFixed(4)}
                            {pos.avgBuyPriceUsd !== null
                              ? ` · Avg ${formatUsd(pos.avgBuyPriceUsd)}`
                              : ''}
                          </Text>
                        </View>
                      </View>

                      <View className="items-end">
                        <Text className="font-sans-semibold text-[15px] text-primary tabular-nums">
                          {pos.valueUsd !== null ? formatUsd(pos.valueUsd) : 'Tap to sell'}
                        </Text>
                        {pos.unrealizedPnlUsd !== null ? (
                          <Text
                            className="mt-0.5 font-sans-medium text-[13px] tabular-nums"
                            style={{ color: pnlColor }}
                          >
                            {formatSignedUsd(pos.unrealizedPnlUsd)}
                          </Text>
                        ) : (
                          <Text className="mt-0.5 font-sans text-[12px] text-muted">
                            Tap to sell
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Recent Activity Preview */}
            {showRecentActivity ? (
              <View className="mt-2">
                <View className="mb-2 flex-row items-center justify-between px-1">
                  <Text className="font-sans-semibold text-[15px] text-primary">
                    Recent activity
                  </Text>
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      router.push('/transactions');
                    }}
                    className="flex-row items-center gap-0.5 active:opacity-70"
                  >
                    <Text className="font-sans-medium text-[13px] text-secondary">
                      View all
                    </Text>
                    <ChevronRight size={14} color={COLORS.secondary} />
                  </Pressable>
                </View>
                {devnetTrades.slice(0, 3).map((trade) => (
                  <TransactionRow key={trade.id} trade={trade} />
                ))}
              </View>
            ) : null}
          </View>
        )}

        {/* TiltGuard Optional Settings Card */}
        <TiltGuardCard />

        <CoinGeckoAttribution stale={portfolio?.stale} />
      </ScrollView>

      <CreateAlertModal
        visible={Boolean(alertTarget)}
        initialSymbol={alertTarget?.symbol ?? 'NIKU'}
        initialToken={
          alertTarget
            ? {
                mint: alertTarget.mint,
                tokenSymbol: alertTarget.symbol,
                amount: alertTarget.amount,
                defaultTriggerType: 'EXIT_BELOW_USD',
              }
            : undefined
        }
        expoPushToken={expoPushToken}
        onClose={() => setAlertTarget(null)}
      />
    </SafeAreaView>
  );
}
