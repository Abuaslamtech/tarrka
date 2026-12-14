import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { FairPriceBadge } from '@/components/FairPriceBadge';
import { SkeletonStockDetail } from '@/components/SkeletonCard';
import { SparklineChart } from '@/components/SparklineChart';
import { SpreadMeter } from '@/components/SpreadMeter';
import { COLORS } from '@/constants/colors';
import { useStockChart, useStockDetail } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePortfolio } from '@/hooks/usePortfolio';
import { usePositionExit } from '@/hooks/usePositionExit';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import { IssuerQuote, UsMarketSession } from '@/types/api';
import {
  formatCompactUsd,
  formatSignedPct,
  formatSignedUsd,
  formatUsd,
  splitUsdParts,
} from '@/utils/format';

interface StockDetailScreenProps {
  symbol: string;
}

const SESSION_SHORT: Record<UsMarketSession, string> = {
  OPEN: 'NYSE OPEN',
  AFTER_HOURS: 'AFTER-HOURS',
  WEEKEND: 'WEEKEND 24/7',
};

function updatedLabel(value: string): string {
  const updatedAt = Date.parse(value);
  if (!Number.isFinite(updatedAt)) return 'Update time unavailable';
  const ageSeconds = Math.max(0, Math.floor((Date.now() - updatedAt) / 1000));
  if (ageSeconds < 60) return 'Updated just now';
  if (ageSeconds < 3600) return `Updated ${Math.floor(ageSeconds / 60)}m ago`;
  return `Updated ${Math.floor(ageSeconds / 3600)}h ago`;
}

export function StockDetailScreen({ symbol }: StockDetailScreenProps) {
  const router = useRouter();
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const { networkMode } = useMobileWalletSession();
  const demoPreview = useWalletSheetStore((s) => s.demoPreview);
  const { portfolioQuery, devnetTradesQuery } = usePortfolio(demoPreview);
  const [chartRange, setChartRange] = useState<'24H' | '7D'>('24H');
  const [selectedIssuerId, setSelectedIssuerId] = useState<'xstocks' | 'ondo' | undefined>();

  const {
    data: detail,
    isLoading,
    isError,
    error,
    refetch: refetchDetail,
  } = useStockDetail(symbol);
  const {
    data: chart,
    isError: chartIsError,
    refetch: refetchChart,
  } = useStockChart(symbol, chartRange);

  const activeIssuer: IssuerQuote | undefined =
    detail?.issuers.find((i) => i.issuerId === selectedIssuerId) ??
    detail?.recommendedIssuer ??
    detail?.issuers[0];

  const livePrice = activeIssuer?.onchainPriceUsd ?? detail?.onchainPriceUsd ?? null;
  const refPrice = detail?.referencePriceUsd ?? null;
  const dollarDelta =
    livePrice !== null && refPrice !== null ? livePrice - refPrice : null;

  const activeSpreadPct = activeIssuer?.spreadPct ?? detail?.spreadPct ?? null;
  const livePriceParts = splitUsdParts(livePrice);
  const mainnetHoldingAmount = activeIssuer
    ? (portfolioQuery.data?.tokenizedStocks.find((holding) => holding.mint === activeIssuer.solanaMint)
        ?.amount ?? 0)
    : 0;
  const devnetPosition = devnetTradesQuery.data?.positions.find(
    (position) => position.symbol.toUpperCase() === symbol.toUpperCase(),
  );
  const positionAmount = networkMode === 'devnet' ? (devnetPosition?.netQuantity ?? 0) : mainnetHoldingAmount;
  const positionExitQuery = usePositionExit(
    networkMode === 'mainnet' && positionAmount > 0 ? (activeIssuer?.solanaMint ?? null) : null,
    positionAmount,
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      {/* Clean Top Header */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <View className="flex-1 flex-row items-center gap-3 pr-2">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back to markets"
            className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.95]"
          >
            <ArrowLeft size={17} color={COLORS.primary} />
          </Pressable>
          <View className="flex-1">
            <View className="flex-row items-baseline gap-2">
              <Text className="font-sans-bold text-[17px] text-primary">
                {detail?.symbol ?? symbol.toUpperCase()}
              </Text>
              <Text className="font-sans-medium text-[12px] text-muted">
                {activeIssuer?.tokenSymbol ?? detail?.primaryTokenSymbol ?? 'RWA'}
              </Text>
            </View>
            {detail ? (
              <Text className="font-sans text-[13px] text-secondary" numberOfLines={1}>
                {detail.name}
              </Text>
            ) : null}
          </View>
        </View>

        <View className="flex-row items-center gap-2.5">
          {detail ? (
            <View className="flex-row items-center gap-1.5 rounded-full bg-surface px-2.5 py-1">
              <View
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: COLORS.emerald }}
              />
              <Text className="font-sans-medium text-[11px] text-secondary">
                {SESSION_SHORT[detail.marketSession]}
              </Text>
            </View>
          ) : null}
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              router.push({
                pathname: '/(tabs)/alerts',
                params: { symbol: detail?.symbol ?? symbol },
              });
            }}
            accessibilityRole="button"
            accessibilityLabel={`Create alert for ${detail?.symbol ?? symbol}`}
            className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.95]"
          >
            <Bell size={16} color={COLORS.primary} />
          </Pressable>
        </View>
      </View>

      {isLoading && !detail ? (
        <SkeletonStockDetail />
      ) : !detail ? (
        <View className="flex-1 items-center justify-center px-8">
          <View
            className="h-12 w-12 items-center justify-center rounded-full border"
            style={{ backgroundColor: COLORS.amberSoft, borderColor: COLORS.amberBorder }}
          >
            <AlertTriangle size={20} color={COLORS.amber} />
          </View>
          <Text className="mt-4 text-center font-display text-lg text-primary">
            Couldn’t load {symbol.toUpperCase()}
          </Text>
          <Text className="mt-1.5 text-center font-sans text-sm leading-5 text-secondary">
            {error instanceof Error ? error.message : 'Market data is temporarily unavailable.'}
          </Text>
          <Pressable
            onPress={() => void refetchDetail()}
            accessibilityRole="button"
            accessibilityLabel={`Retry loading ${symbol.toUpperCase()}`}
            className="mt-5 flex-row items-center gap-2 rounded-full bg-brand-emerald px-5 py-3 active:scale-[0.97]"
          >
            <RefreshCw size={14} color={COLORS.canvas} />
            <Text className="font-sans-semibold text-sm text-canvas">Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            className="flex-1 px-4"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: 28 }}
          >
            {isError ? (
              <View className="mb-3 rounded-xl border px-3 py-2" style={{ borderColor: COLORS.amberBorder, backgroundColor: COLORS.amberSoft }}>
                <Text className="font-sans text-[12px] text-primary">
                  Couldn’t refresh market data. Showing the last available values.
                </Text>
              </View>
            ) : null}
            {/* Clean Price Hero with Dimmed Decimals */}
            <View className="mb-5">
              <View className="mb-2 flex-row items-center justify-between">
                <Text
                  className="font-sans text-[11px]"
                  style={{ color: detail.stale ? COLORS.amber : COLORS.muted }}
                  accessibilityLiveRegion="polite"
                >
                  {networkMode === 'devnet' ? 'Devnet' : 'Mainnet'} · {detail.sampleData ? 'Sample prices' : detail.stale ? 'Cached prices' : updatedLabel(detail.updatedAt)}
                </Text>
                {detail.referencePriceUsd === null ? (
                  <Text className="font-sans text-[11px] text-brand-amber">
                    Wall St reference unavailable
                  </Text>
                ) : null}
              </View>
              <View className="flex-row items-baseline gap-2.5 px-0.5">
                <Text className="font-sans-bold text-[40px] leading-[46px] tracking-tight text-primary tabular-nums">
                  {livePriceParts.whole}
                  <Text className="text-secondary">{livePriceParts.fraction}</Text>
                </Text>
                {detail.priceChange24hPct !== null ? (
                  <Text
                    className="font-sans-semibold text-[14px] tabular-nums"
                    style={{
                      color:
                        detail.priceChange24hPct >= 0
                          ? COLORS.emerald
                          : COLORS.crimson,
                    }}
                  >
                    {formatSignedPct(detail.priceChange24hPct, 2)}
                  </Text>
                ) : null}
              </View>

              {/* Fair-Price Guard Card */}
              <View className="mt-4 rounded-3xl border border-hairline bg-surface p-5">
                <View className="flex-row items-center justify-between">
                  <Text className="font-sans-semibold text-[14px] text-primary">
                    Fair-Price Guard
                  </Text>
                  <FairPriceBadge status={detail.buyStatus} spreadPct={activeSpreadPct} />
                </View>

                <View className="mt-4 flex-row justify-between border-t border-hairline pt-4">
                  <View>
                    <Text className="font-sans text-[12px] text-muted">Solana pool</Text>
                    <Text className="mt-1 font-sans-semibold text-[15px] text-primary tabular-nums">
                      {formatUsd(livePrice)}
                    </Text>
                  </View>
                  <View className="items-center">
                    <Text className="font-sans text-[12px] text-muted">Delta / share</Text>
                    <Text
                      className="mt-1 font-sans-semibold text-[15px] tabular-nums"
                      style={{
                        color:
                          dollarDelta === null
                            ? COLORS.muted
                            : dollarDelta <= 0
                              ? COLORS.emerald
                              : COLORS.crimson,
                      }}
                    >
                      {formatSignedUsd(dollarDelta)}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="font-sans text-[12px] text-muted">Wall St ref</Text>
                    <Text className="mt-1 font-sans-semibold text-[15px] text-secondary tabular-nums">
                      {refPrice === null ? 'Unavailable' : formatUsd(refPrice)}
                    </Text>
                  </View>
                </View>

                <SpreadMeter spreadPct={activeSpreadPct} />
              </View>
            </View>

            {/* OHLCV Chart Section */}
            <View className="mb-2.5 flex-row items-center justify-between">
              <Text className="font-sans-semibold text-[16px] text-primary">
                On-chain price action
              </Text>
              <View className="flex-row gap-1 rounded-full border border-hairline bg-surface p-0.5">
                {(['24H', '7D'] as const).map((range) => {
                  const active = chartRange === range;
                  return (
                    <Pressable
                      key={range}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setChartRange(range);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`${range} price chart`}
                      accessibilityState={{ selected: active }}
                      className="rounded-full px-3 py-1"
                      style={{
                        backgroundColor: active ? COLORS.surfaceElevated : COLORS.transparent,
                      }}
                    >
                      <Text
                        className="font-sans-semibold text-[12px]"
                        style={{ color: active ? COLORS.primary : COLORS.muted }}
                      >
                        {range}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="mb-6">
              {chartIsError ? (
                <View className="flex-row items-center justify-between rounded-2xl border border-hairline bg-surface px-4 py-3">
                  <Text className="mr-3 flex-1 font-sans text-xs leading-4 text-secondary">
                    Price chart is unavailable. The price and spread summary remain available.
                  </Text>
                  <Pressable
                    onPress={() => void refetchChart()}
                    accessibilityRole="button"
                    accessibilityLabel="Retry loading price chart"
                    className="flex-row items-center gap-1.5 rounded-full border border-hairline-bright bg-surface-elevated px-3 py-2"
                  >
                    <RefreshCw size={12} color={COLORS.primary} />
                    <Text className="font-sans-semibold text-[11px] text-primary">Retry</Text>
                  </Pressable>
                </View>
              ) : (
                <SparklineChart
                  points={chart?.points ?? []}
                  referencePriceUsd={detail.referencePriceUsd}
                  livePriceUsd={livePrice}
                />
              )}
            </View>

            {positionAmount > 0 ? (
              <View className="mb-5 rounded-2xl border border-hairline bg-surface px-4 py-3">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="font-sans-semibold text-[13px] text-primary">
                      Your position · {positionAmount.toLocaleString(undefined, { maximumFractionDigits: 6 })} shares
                    </Text>
                    <Text className="mt-1 font-sans text-[11px] text-muted">
                      {networkMode === 'mainnet'
                        ? positionExitQuery.data
                          ? `Estimated exit · ${positionExitQuery.data.source === 'jupiter' ? 'live Jupiter quote' : 'price estimate'}`
                          : 'Exit value is being quoted'
                        : 'Devnet simulated position · no live exit quote'}
                    </Text>
                  </View>
                  {networkMode === 'mainnet' && positionExitQuery.data ? (
                    <Text className="font-sans-semibold text-[14px] text-primary tabular-nums">
                      {formatUsd(positionExitQuery.data.trueExitUsd)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            {/* Issuer Route Comparison */}
            <View className="mb-2.5 flex-row items-center justify-between px-0.5">
              <Text className="font-sans-semibold text-[16px] text-primary">
                Issuer routing ({detail.issuers.length})
              </Text>
                <Text className="font-sans text-[12px] text-muted">
                  {detail.stale ? 'Cached quotes · tap to select' : 'Tap to select'}
                </Text>
            </View>

            <View className="mb-4 gap-2.5">
              {detail.issuers.map((issuer) => {
                const isSelected = activeIssuer?.issuerId === issuer.issuerId;
                const isRecommended = detail.recommendedIssuer?.issuerId === issuer.issuerId;

                return (
                  <Pressable
                    key={issuer.issuerId}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setSelectedIssuerId(issuer.issuerId);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${issuer.tokenSymbol}, ${issuer.issuerName}, price ${formatUsd(issuer.onchainPriceUsd)}, liquidity ${formatCompactUsd(issuer.liquidityUsd)}, spread ${formatSignedPct(issuer.spreadPct)}${isRecommended ? ', recommended route' : ''}`}
                    className="rounded-2xl border p-4 active:scale-[0.99]"
                    style={{
                      backgroundColor: isSelected ? COLORS.surfaceElevated : COLORS.surface,
                      borderColor: isSelected ? COLORS.hairlineBright : COLORS.hairline,
                    }}
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2">
                        <View
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: isSelected ? COLORS.emerald : COLORS.muted,
                          }}
                        />
                        <Text className="font-sans-semibold text-[15px] text-primary">
                          {issuer.tokenSymbol}
                        </Text>
                        <Text className="font-sans text-[13px] text-secondary">
                          {issuer.issuerName}
                        </Text>
                        {isRecommended ? (
                          <View
                            className="flex-row items-center gap-1 rounded-full border px-2 py-0.5"
                            style={{
                              backgroundColor: COLORS.emeraldDeep,
                              borderColor: COLORS.emeraldBorder,
                            }}
                          >
                            <CheckCircle2 size={11} color={COLORS.emerald} />
                            <Text className="font-sans-semibold text-[11px] text-brand-emerald">
                              Best
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text className="font-sans-semibold text-[15px] text-primary tabular-nums">
                        {formatUsd(issuer.onchainPriceUsd)}
                      </Text>
                    </View>

                    <View className="mt-2 flex-row items-center justify-between">
                      <Text className="font-sans text-[13px] text-muted tabular-nums">
                        Liquidity {formatCompactUsd(issuer.liquidityUsd)} · {issuer.liquidityGrade}
                      </Text>
                      <Text className="font-sans-medium text-[13px] text-secondary tabular-nums">
                        Spread {formatSignedPct(issuer.spreadPct)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>

            <CoinGeckoAttribution stale={detail.stale} />
          </ScrollView>

          {/* Sticky Bottom 1-Tap Execution Dock */}
          <View className="border-t border-hairline bg-canvas px-4 pb-3 pt-3">
            <View className="flex-row gap-3">
              <Pressable
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  openTradeSheet({
                    symbol: detail.symbol,
                    side: 'BUY',
                    issuerId: activeIssuer?.issuerId,
                    sampleData: detail.sampleData,
                    tokenSymbol: activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol,
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel={`Buy ${activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol}`}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-brand-emerald py-3.5 active:scale-[0.98]"
              >
                <ArrowDownLeft size={16} color={COLORS.canvas} strokeWidth={2.4} />
                <Text className="font-sans-semibold text-[15px] text-canvas">
                  Buy {activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  openTradeSheet({
                    symbol: detail.symbol,
                    side: 'SELL',
                    issuerId: activeIssuer?.issuerId,
                    sampleData: detail.sampleData,
                    tokenSymbol: activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol,
                    holdingAmount: networkMode === 'mainnet' ? mainnetHoldingAmount : undefined,
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel={`Sell ${activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol}`}
                className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline bg-surface py-3.5 active:scale-[0.98]"
              >
                <ArrowUpRight size={16} color={COLORS.primary} strokeWidth={2.2} />
                <Text className="font-sans-semibold text-[15px] text-primary">
                  Sell {activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol}
                </Text>
              </Pressable>
            </View>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
