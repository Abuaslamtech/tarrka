import { useRouter } from 'expo-router';
import { ArrowLeft, Bell, CheckCircle2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { FairPriceBadge } from '@/components/FairPriceBadge';
import { MarketSessionPill } from '@/components/MarketSessionPill';
import { SkeletonCard } from '@/components/SkeletonCard';
import { SparklineChart } from '@/components/SparklineChart';
import { COLORS } from '@/constants/colors';
import { useStockChart, useStockDetail } from '@/hooks/useMarkets';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { IssuerQuote } from '@/types/api';

interface StockDetailScreenProps {
  symbol: string;
}

function formatUsd(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `$${value.toFixed(2)}`;
}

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

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top', 'bottom']}>
      <View className="mb-3 flex-row items-center justify-between">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 active:scale-[0.98]"
        >
          <ArrowLeft size={16} color={COLORS.primary} />
          <Text className="text-xs font-semibold text-primary">Markets</Text>
        </Pressable>

        {detail ? <MarketSessionPill session={detail.marketSession} /> : null}
      </View>

      {isLoading || !detail ? (
        <View className="flex-1">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
          <View className="mb-4 rounded-2xl border border-hairline bg-surface p-4">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-3">
                <Text className="text-2xl font-bold text-primary">{detail.symbol}</Text>
                <Text className="mt-0.5 text-sm text-secondary">{detail.name}</Text>
              </View>
              <FairPriceBadge status={detail.buyStatus} spreadPct={detail.spreadPct} />
            </View>

            <View className="mt-4 flex-row justify-between border-t border-hairline pt-3">
              <View>
                <Text className="text-[11px] font-medium text-muted">Solana Live</Text>
                <Text className="mt-0.5 text-xl font-bold text-primary tabular-nums">
                  {formatUsd(activeIssuer?.onchainPriceUsd ?? detail.onchainPriceUsd)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-[11px] font-medium text-muted">Wall Street Ref</Text>
                <Text className="mt-0.5 text-xl font-bold text-secondary tabular-nums">
                  {formatUsd(detail.referencePriceUsd)}
                </Text>
              </View>
            </View>
          </View>

          <View className="mb-2 flex-row items-center justify-between">
            <Text className="text-sm font-bold text-primary">Price History</Text>
            <View className="flex-row gap-2">
              {(['24H', '7D'] as const).map((range) => (
                <Pressable
                  key={range}
                  onPress={() => setChartRange(range)}
                  className={`rounded-lg border px-2.5 py-1 ${
                    chartRange === range
                      ? 'border-brand-emerald bg-brand-emerald/15'
                      : 'border-hairline bg-surface'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      chartRange === range ? 'text-brand-emerald' : 'text-secondary'
                    }`}
                  >
                    {range}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="mb-4">
            <SparklineChart points={chart?.points ?? []} />
          </View>

          <Text className="mb-2 text-sm font-bold text-primary">
            Issuer Comparison ({detail.issuers.length})
          </Text>
          {detail.issuers.map((issuer) => {
            const isSelected = activeIssuer?.issuerId === issuer.issuerId;
            const isRecommended = detail.recommendedIssuer?.issuerId === issuer.issuerId;

            return (
              <Pressable
                key={issuer.issuerId}
                onPress={() => setSelectedIssuerId(issuer.issuerId)}
                className={`mb-2.5 rounded-2xl border p-3.5 active:scale-[0.98] ${
                  isSelected
                    ? 'border-brand-emerald bg-brand-emerald/10'
                    : 'border-hairline bg-surface'
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-sm font-bold text-primary">{issuer.tokenSymbol}</Text>
                    <Text className="text-xs text-secondary">{issuer.issuerName}</Text>
                    {isRecommended ? (
                      <View className="flex-row items-center gap-1 rounded bg-brand-emerald/20 px-1.5 py-0.5">
                        <CheckCircle2 size={10} color={COLORS.emerald} />
                        <Text className="text-[10px] font-bold text-brand-emerald">BEST</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text className="text-sm font-bold text-primary tabular-nums">
                    {formatUsd(issuer.onchainPriceUsd)}
                  </Text>
                </View>

                <View className="mt-2 flex-row justify-between">
                  <Text className="text-xs text-muted tabular-nums">
                    Liquidity: {issuer.liquidityGrade} (${Math.round(issuer.liquidityUsd).toLocaleString()})
                  </Text>
                  <Text className="text-xs font-semibold text-secondary tabular-nums">
                    Spread:{' '}
                    {issuer.spreadPct !== null
                      ? `${issuer.spreadPct > 0 ? '+' : ''}${issuer.spreadPct.toFixed(2)}%`
                      : '—'}
                  </Text>
                </View>
              </Pressable>
            );
          })}

          <View className="mt-3 flex-row gap-3">
            <Pressable
              onPress={() =>
                openTradeSheet({
                  symbol: detail.symbol,
                  side: 'BUY',
                  issuerId: activeIssuer?.issuerId,
                })
              }
              className="flex-1 items-center rounded-2xl bg-brand-emerald py-3.5 active:scale-[0.98]"
            >
              <Text className="text-sm font-bold text-canvas">
                1-Tap Buy {activeIssuer?.tokenSymbol ?? detail.primaryTokenSymbol}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                openTradeSheet({
                  symbol: detail.symbol,
                  side: 'SELL',
                  issuerId: activeIssuer?.issuerId,
                })
              }
              className="flex-1 items-center rounded-2xl border border-hairline bg-surface-elevated py-3.5 active:scale-[0.98]"
            >
              <Text className="text-sm font-bold text-primary">1-Tap Sell</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => router.push({ pathname: '/(tabs)/alerts', params: { symbol: detail.symbol } })}
            className="mt-3 mb-4 flex-row items-center justify-center gap-2 rounded-2xl border border-hairline bg-surface py-3 active:scale-[0.98]"
          >
            <Bell size={15} color={COLORS.accent} />
            <Text className="text-xs font-semibold text-brand-accent">
              Set After-Hours Deal Alert
            </Text>
          </Pressable>

          <CoinGeckoAttribution stale={detail.stale} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
