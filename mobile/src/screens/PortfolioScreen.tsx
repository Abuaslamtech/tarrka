import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ChevronRight, History, ShieldCheck, Wallet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { SkeletonCard, SkeletonRow } from '@/components/SkeletonCard';
import { TickerAvatar } from '@/components/TickerAvatar';
import { TransactionRow } from '@/components/TransactionRow';
import { COLORS } from '@/constants/colors';
import { useMarketsFeed } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePortfolio, valueDevnetPositions } from '@/hooks/usePortfolio';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import {
  formatSignedPct,
  formatSignedUsd,
  formatUsd,
  splitUsdParts,
  truncateAddress,
} from '@/utils/format';

type HoldingFilter = 'ALL' | 'EQUITIES' | 'CRYPTO' | 'POSITIONS';

export function PortfolioScreen() {
  const router = useRouter();
  const { publicKey, networkMode } = useMobileWalletSession();
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const demoPreview = useWalletSheetStore((s) => s.demoPreview);
  const openWalletSheet = useWalletSheetStore((s) => s.open);

  const [filter, setFilter] = useState<HoldingFilter>('ALL');

  const isDevnetSandbox = networkMode === 'devnet' && !demoPreview;

  const { portfolioQuery, devnetTradesQuery } = usePortfolio(demoPreview);
  const { data: marketsData } = useMarketsFeed();
  const portfolio = portfolioQuery.data;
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

  const equities = portfolio?.tokenizedStocks ?? [];
  const crypto = portfolio?.crypto ?? [];

  const stocksTotalUsd = equities.reduce((sum, s) => sum + s.valueUsd, 0);
  const totalUsd = portfolio?.totalUsd ?? 0;
  const equitiesPct = totalUsd > 0 ? Math.round((stocksTotalUsd / totalUsd) * 100) : 0;
  const cryptoPct = totalUsd > 0 ? Math.max(0, 100 - equitiesPct) : 0;

  const filterTabs = useMemo(() => {
    if (isDevnetSandbox) {
      return [
        { key: 'ALL' as const, label: 'All' },
        { key: 'POSITIONS' as const, label: 'Positions', count: devnetValuation.valuedPositions.length },
      ];
    }

    return [
      { key: 'ALL' as const, label: 'All' },
      { key: 'EQUITIES' as const, label: 'Equities', count: equities.length },
      { key: 'CRYPTO' as const, label: 'Crypto', count: crypto.length },
    ];
  }, [isDevnetSandbox, devnetValuation.valuedPositions.length, equities.length, crypto.length]);

  const effectiveFilter = filterTabs.some((t) => t.key === filter) ? filter : 'ALL';

  const showEquities = !isDevnetSandbox && (effectiveFilter === 'ALL' || effectiveFilter === 'EQUITIES');
  const showCrypto = !isDevnetSandbox && (effectiveFilter === 'ALL' || effectiveFilter === 'CRYPTO');
  const showDevnetPositions =
    isDevnetSandbox && (effectiveFilter === 'ALL' || effectiveFilter === 'POSITIONS');
  const showRecentActivity = effectiveFilter === 'ALL' && devnetTrades.length > 0;

  const visibleCount =
    (showEquities ? equities.length : 0) +
    (showCrypto ? crypto.length : 0) +
    (showDevnetPositions ? devnetValuation.valuedPositions.length : 0) +
    (showRecentActivity ? devnetTrades.length : 0);

  const statusLabel = demoPreview
    ? 'Mainnet Demo Preview'
    : isDevnetSandbox
      ? 'Devnet Sandbox · $0 Gas'
      : 'Solana RWA Vault';

  const statusDotColor = demoPreview
    ? COLORS.accent
    : isDevnetSandbox
      ? COLORS.accent
      : COLORS.emerald;

  const devnetBalanceParts = splitUsdParts(devnetValuation.totalValueUsd);
  const mainnetBalanceParts = splitUsdParts(portfolio?.totalUsd ?? 0);

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      {/* Clean Top Header */}
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="font-sans-bold text-[22px] tracking-tight text-primary">Portfolio</Text>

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
            style={{ backgroundColor: statusDotColor }}
          />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 112 }}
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
        {/* Unified Flagship Equity Hero Card */}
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
                BALANCE
              </Text>
              <Pressable
                onPress={openWalletSheet}
                className="flex-row items-center gap-1.5 rounded-full bg-surface-elevated px-2.5 py-1 active:opacity-75"
              >
                <View
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: statusDotColor }}
                />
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

            <View className="mt-5 h-[1px] w-full bg-hairline" />

            <View className="mt-4 flex-row justify-between">
              <View>
                <Text className="font-sans text-[12px] text-muted">Cost basis</Text>
                <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                  {formatUsd(devnetValuation.totalCostBasisUsd)}
                </Text>
              </View>
              <View className="items-center">
                <Text className="font-sans text-[12px] text-muted">Positions</Text>
                <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                  {devnetValuation.valuedPositions.length} RWA
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-sans text-[12px] text-muted">Orders</Text>
                <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                  {devnetTrades.length}
                </Text>
              </View>
            </View>
          </View>
        ) : portfolioQuery.isLoading ? (
          <View>
            <SkeletonCard />
            <SkeletonRow />
            <SkeletonRow />
          </View>
        ) : portfolio ? (
          <View className="relative mb-5 overflow-hidden rounded-3xl border border-hairline bg-surface p-5">
            <View pointerEvents="none" className="absolute inset-0">
              <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="none">
                <Defs>
                  <RadialGradient id="portfolioGlow" cx="92%" cy="6%" r="65%">
                    <Stop
                      offset="0%"
                      stopColor={activeTotalPnlPositive ? COLORS.emerald : COLORS.crimson}
                      stopOpacity="0.10"
                    />
                    <Stop offset="100%" stopColor={COLORS.surface} stopOpacity="0" />
                  </RadialGradient>
                </Defs>
                <Rect x="0" y="0" width="360" height="220" fill="url(#portfolioGlow)" />
              </Svg>
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="font-sans-medium text-[12px] tracking-wide text-secondary">
                BALANCE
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
                  {portfolio.isSeekerVerified ? 'Seeker Pro' : statusLabel}
                </Text>
              </View>
            </View>

            <Text className="mt-2 font-sans-bold text-[42px] leading-[48px] tracking-tight text-primary tabular-nums">
              {mainnetBalanceParts.whole}
              <Text className="text-secondary">{mainnetBalanceParts.fraction}</Text>
            </Text>

            <View className="mt-1.5 flex-row items-center gap-2">
              <Text
                className="font-sans-semibold text-[14px] tabular-nums"
                style={{ color: activeTotalPnlPositive ? COLORS.emerald : COLORS.crimson }}
              >
                {formatSignedUsd(portfolio.totalPnlUsd)}
                {portfolio.totalPnlPct !== null
                  ? ` (${formatSignedPct(portfolio.totalPnlPct)})`
                  : ''}
              </Text>
              <Text className="font-sans text-[13px] text-muted">Total PnL</Text>
            </View>

            {/* RWA vs Crypto Allocation Bar */}
            {totalUsd > 0 ? (
              <View className="mt-5">
                <View className="h-1.5 w-full flex-row overflow-hidden rounded-full bg-surface-elevated">
                  {equitiesPct > 0 ? (
                    <View
                      className="h-full"
                      style={{ width: `${equitiesPct}%`, backgroundColor: COLORS.emerald }}
                    />
                  ) : null}
                  {cryptoPct > 0 ? (
                    <View
                      className="h-full"
                      style={{ width: `${cryptoPct}%`, backgroundColor: COLORS.hairlineBright }}
                    />
                  ) : null}
                </View>
                <View className="mt-2 flex-row items-center justify-between">
                  <Text className="font-sans text-[12px] text-secondary tabular-nums">
                    Equities {equitiesPct}%
                  </Text>
                  <Text className="font-sans text-[12px] text-muted tabular-nums">
                    Crypto {cryptoPct}%
                  </Text>
                </View>
              </View>
            ) : null}

            <View className="mt-5 h-[1px] w-full bg-hairline" />

            <View className="mt-4 flex-row justify-between">
              <View>
                <Text className="font-sans text-[12px] text-muted">Realized</Text>
                <Text
                  className="mt-1 font-sans-semibold text-[15px] tabular-nums"
                  style={{
                    color: portfolio.realizedPnlUsd >= 0 ? COLORS.emerald : COLORS.crimson,
                  }}
                >
                  {formatSignedUsd(portfolio.realizedPnlUsd)}
                </Text>
              </View>
              <View className="items-center">
                <Text className="font-sans text-[12px] text-muted">Holdings</Text>
                <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                  {equities.length} RWA
                </Text>
              </View>
              <View className="items-end">
                <Text className="font-sans text-[12px] text-muted">Unrealized</Text>
                <Text
                  className="mt-1 font-sans-semibold text-[15px] tabular-nums"
                  style={{
                    color: portfolio.unrealizedPnlUsd >= 0 ? COLORS.emerald : COLORS.crimson,
                  }}
                >
                  {formatSignedUsd(portfolio.unrealizedPnlUsd)}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View className="mb-5 rounded-3xl border border-hairline bg-surface p-5">
            <Text className="font-sans-bold text-[20px] tracking-tight text-primary">
              Your portfolio starts here
            </Text>
            <Text className="mt-1.5 font-sans text-[14px] leading-5 text-secondary">
              Connect a Solana wallet or enable Demo Preview to track live tokenized equities and
              PnL.
            </Text>
            <Pressable
              onPress={openWalletSheet}
              className="mt-4 self-start rounded-full bg-brand-emerald px-5 py-2.5 active:scale-[0.97]"
            >
              <Text className="font-sans-semibold text-[14px] text-canvas">
                Open Wallet Controls
              </Text>
            </Pressable>
          </View>
        )}

        {/* Clean Action Card for Transaction History */}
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
                {devnetTrades.length === 1 ? 'order recorded' : 'orders recorded'}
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
                        color:
                          tab.key === 'EQUITIES' || tab.key === 'POSITIONS'
                            ? COLORS.emerald
                            : COLORS.secondary,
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

        {/* Unified Holdings & Activity List */}
        {!portfolioQuery.isLoading && visibleCount === 0 ? (
          <View className="mb-4 rounded-2xl border border-hairline bg-surface p-5">
            <Text className="font-sans text-[14px] leading-5 text-secondary">
              {isDevnetSandbox
                ? 'No Devnet trades yet. Pick any stock on Markets to place a $0 gas test order, or toggle Demo Preview in Wallet controls.'
                : 'No holdings in this view yet. Open Wallet controls to toggle Demo Preview or place a $0 Devnet order.'}
            </Text>
          </View>
        ) : (
          <View className="mb-2">
            {/* Tokenized Equities */}
            {showEquities
              ? equities.map((stock) => {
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
                })
              : null}

            {/* Crypto Balances */}
            {showCrypto
              ? crypto.map((coin) => (
                  <View
                    key={coin.mint}
                    className="flex-row items-center justify-between rounded-2xl px-1 py-3.5"
                  >
                    <View className="flex-1 flex-row items-center gap-3.5 pr-3">
                      <TickerAvatar symbol={coin.symbol} size="md" />
                      <View className="flex-1">
                        <Text className="font-sans-semibold text-[15px] text-primary">
                          {coin.symbol}
                        </Text>
                        <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
                          {coin.amount.toFixed(4)} {coin.symbol}
                        </Text>
                      </View>
                    </View>

                    <View className="items-end">
                      <Text className="font-sans-semibold text-[15px] text-primary tabular-nums">
                        {formatUsd(coin.valueUsd)}
                      </Text>
                      <Text className="mt-0.5 font-sans text-[13px] text-muted">Solana</Text>
                    </View>
                  </View>
                ))
              : null}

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
                            {pos.netQuantity.toFixed(4)} sh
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
                            {pos.unrealizedPnlPct !== null
                              ? ` (${formatSignedPct(pos.unrealizedPnlPct, 1)})`
                              : ''}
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

        <CoinGeckoAttribution stale={portfolio?.stale} />
      </ScrollView>
    </SafeAreaView>
  );
}
