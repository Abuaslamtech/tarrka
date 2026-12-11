import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Bell, CheckCircle2 } from 'lucide-react-native';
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
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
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

export function StockDetailScreen({ symbol }: StockDetailScreenProps) {
  const router = useRouter();
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const [chartRange, setChartRange] = useState<'24H' | '7D'>('24H');
  const [selectedIssuerId, setSelectedIssuerId] = useState<'xstocks' | 'ondo' | undefined>();

  const { data: detail, isLoading } = useStockDetail(symbol);
  const { data: chart } = useStockChart(symbol, chartRange);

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

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      {/* Clean Top Header */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <View className="flex-1 flex-row items-center gap-3 pr-2">
          <Pressable
            onPress={() => router.back()}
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
            className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.95]"
          >
            <Bell size={16} color={COLORS.primary} />
          </Pressable>
        </View>
      </View>

      {isLoading || !detail ? (
        <SkeletonStockDetail />
      ) : (
        <>
          <ScrollView
            className="flex-1 px-4"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: 8, paddingBottom: 28 }}
          >
            {/* Clean Price Hero with Dimmed Decimals */}
            <View className="mb-5">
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
                      {formatUsd(refPrice)}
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
              <SparklineChart
                points={chart?.points ?? []}
                referencePriceUsd={detail.referencePriceUsd}
                livePriceUsd={livePrice}
              />
            </View>

            {/* Issuer Route Comparison */}
            <View className="mb-2.5 flex-row items-center justify-between px-0.5">
              <Text className="font-sans-semibold text-[16px] text-primary">
                Issuer routing ({detail.issuers.length})
              </Text>
              <Text className="font-sans text-[12px] text-muted">Tap to select</Text>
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
                  });
                }}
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
                  });
                }}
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
