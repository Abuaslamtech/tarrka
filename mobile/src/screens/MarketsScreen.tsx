import { useRouter } from 'expo-router';
import { Search, Wallet } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { FairPriceBadge } from '@/components/FairPriceBadge';
import { MarketSessionPill } from '@/components/MarketSessionPill';
import { SkeletonCard } from '@/components/SkeletonCard';
import { COLORS } from '@/constants/colors';
import { useMarketsFeed } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { LiquidityGrade, StockSummary } from '@/types/api';

type FilterTab = 'ALL' | 'ON_SALE' | 'ETFS';

const LIQUIDITY_DOT: Record<LiquidityGrade, string> = {
  DEEP: 'bg-brand-emerald',
  MODERATE: 'bg-brand-amber',
  THIN: 'bg-brand-crimson',
};

function formatUsd(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return `$${value.toFixed(2)}`;
}

export function MarketsScreen() {
  const router = useRouter();
  const { data, isLoading, isRefetching, refetch, isError, error } = useMarketsFeed();
  const { publicKey, networkMode, connect } = useMobileWalletSession();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterTab>('ALL');

  const filteredStocks = useMemo(() => {
    const items = data?.stocks ?? [];
    const q = search.trim().toLowerCase();

    return items.filter((item) => {
      if (filter === 'ON_SALE' && item.buyStatus !== 'ON_SALE') return false;
      if (filter === 'ETFS' && !item.isEtf) return false;
      if (!q) return true;
      return (
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.primaryTokenSymbol.toLowerCase().includes(q)
      );
    });
  }, [data?.stocks, filter, search]);

  const renderStockRow = ({ item }: { item: StockSummary }) => (
    <Pressable
      onPress={() => router.push({ pathname: '/stock/[symbol]', params: { symbol: item.symbol } })}
      className="mb-3 rounded-2xl border border-hairline bg-surface p-4 active:scale-[0.98]"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-bold text-primary">{item.symbol}</Text>
            <Text className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-secondary">
              {item.primaryTokenSymbol}
            </Text>
            <View className={`h-2 w-2 rounded-full ${LIQUIDITY_DOT[item.liquidityGrade]}`} />
          </View>
          <Text className="mt-1 text-xs text-secondary" numberOfLines={1}>
            {item.name}
          </Text>
        </View>

        <View className="items-end">
          <Text className="text-base font-bold text-primary tabular-nums">
            {formatUsd(item.onchainPriceUsd)}
          </Text>
          <View className="mt-1">
            <FairPriceBadge status={item.buyStatus} spreadPct={item.spreadPct} />
          </View>
        </View>
      </View>

      <View className="mt-3 flex-row items-center justify-between border-t border-hairline pt-2.5">
        <Text className="text-[11px] text-muted tabular-nums">
          Wall St Ref: {formatUsd(item.referencePriceUsd)}
        </Text>
        <Text className="text-[11px] font-medium text-secondary">
          Liquidity: {item.liquidityGrade}
        </Text>
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <View className="mb-3 flex-row items-center justify-between">
        <View>
          <Text className="text-2xl font-bold text-primary">AfterHours</Text>
          <View className="mt-1.5">
            <MarketSessionPill session={data?.marketSession ?? 'AFTER_HOURS'} />
          </View>
        </View>

        <Pressable
          onPress={() => {
            if (!publicKey) void connect();
          }}
          className="flex-row items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 active:scale-[0.98]"
        >
          <Wallet size={15} color={publicKey ? COLORS.emerald : COLORS.secondary} />
          <View>
            <Text className="text-xs font-semibold text-primary">
              {publicKey ? `${publicKey.slice(0, 4)}...${publicKey.slice(-4)}` : 'Connect'}
            </Text>
            <Text className="text-[10px] font-medium uppercase text-brand-accent">
              {networkMode}
            </Text>
          </View>
        </Pressable>
      </View>

      <View className="mb-3 flex-row items-center rounded-xl border border-hairline bg-surface px-3 py-2.5">
        <Search size={16} color={COLORS.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search NVDA, TSLA, SPY..."
          placeholderTextColor={COLORS.muted}
          className="ml-2.5 flex-1 text-sm text-primary"
          autoCapitalize="characters"
        />
      </View>

      <View className="mb-3 flex-row gap-2">
        {(
          [
            { key: 'ALL', label: 'All Stocks' },
            { key: 'ON_SALE', label: 'On Sale' },
            { key: 'ETFS', label: 'ETFs' },
          ] as Array<{ key: FilterTab; label: string }>
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              className={`rounded-xl border px-3.5 py-2 ${
                active
                  ? 'border-brand-emerald bg-brand-emerald/15'
                  : 'border-hairline bg-surface'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  active ? 'text-brand-emerald' : 'text-secondary'
                }`}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View className="flex-1">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : isError ? (
        <View className="flex-1 items-center justify-center rounded-2xl border border-hairline bg-surface p-6">
          <Text className="text-base font-bold text-primary">Unable to load markets</Text>
          <Text className="mt-1 text-center text-xs text-secondary">
            {error instanceof Error ? error.message : 'Check API connection'}
          </Text>
          <Pressable
            onPress={() => void refetch()}
            className="mt-4 rounded-xl bg-brand-emerald px-5 py-2.5 active:scale-[0.98]"
          >
            <Text className="text-xs font-bold text-canvas">Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredStocks}
          keyExtractor={(item) => item.symbol}
          renderItem={renderStockRow}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={COLORS.emerald}
            />
          }
          ListFooterComponent={<CoinGeckoAttribution stale={data?.stale} />}
          ListEmptyComponent={
            <View className="items-center rounded-2xl border border-hairline bg-surface p-6">
              <Text className="text-sm font-semibold text-primary">No matching stocks</Text>
              <Text className="mt-1 text-xs text-secondary">
                Try clearing your filter or search query.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
