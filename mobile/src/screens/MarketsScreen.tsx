import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Search, Wallet, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TarkkaMark } from '@/assets/icons/TarkkaMark';
import { TarkkaHorizon } from '@/components/TarkkaHorizon';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { MarketAssetRow } from '@/components/MarketAssetRow';
import { SkeletonRow, SkeletonSpreadGauge } from '@/components/SkeletonCard';
import { SpreadRadarStrip } from '@/components/SpreadRadarStrip';
import { COLORS } from '@/constants/colors';
import { useMarketsFeed } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePortfolio } from '@/hooks/usePortfolio';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import { StockSummary } from '@/types/api';
import { truncateAddress } from '@/utils/format';

type FilterTab = 'ALL' | 'ON_SALE' | 'ETFS' | 'TECH';

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'ON_SALE', label: 'On Sale' },
  { key: 'ETFS', label: 'ETFs' },
  { key: 'TECH', label: 'Tech' },
];

export function MarketsScreen() {
  const router = useRouter();
  const { data, isLoading, isRefetching, refetch, isError, error } = useMarketsFeed();
  const { publicKey, networkMode } = useMobileWalletSession();
  const demoPreview = useWalletSheetStore((s) => s.demoPreview);
  const openWalletSheet = useWalletSheetStore((s) => s.open);
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const { portfolioQuery, devnetTradesQuery } = usePortfolio(demoPreview);

  const ownedBySymbol = useMemo(() => {
    const map = new Map<string, number>();
    if (networkMode === 'devnet' && !demoPreview) {
      for (const pos of devnetTradesQuery.data?.positions ?? []) {
        map.set(pos.symbol.toUpperCase(), pos.netQuantity);
      }
      return map;
    }
    for (const stock of portfolioQuery.data?.tokenizedStocks ?? []) {
      const base = stock.symbol.replace(/(X|ON)$/i, '').toUpperCase();
      map.set(base, (map.get(base) ?? 0) + stock.amount);
    }
    return map;
  }, [networkMode, demoPreview, devnetTradesQuery.data?.positions, portfolioQuery.data?.tokenizedStocks]);

  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('ALL');

  const onSaleCount = useMemo(
    () => (data?.stocks ?? []).filter((s) => s.buyStatus === 'ON_SALE').length,
    [data?.stocks],
  );

  const filteredStocks = useMemo(() => {
    const items = data?.stocks ?? [];
    const q = search.trim().toLowerCase();

    return items.filter((item) => {
      if (filter === 'ON_SALE' && item.buyStatus !== 'ON_SALE') return false;
      if (filter === 'ETFS' && !item.isEtf) return false;
      if (filter === 'TECH' && item.category !== 'TECH') return false;
      if (!q) return true;
      return (
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.primaryTokenSymbol.toLowerCase().includes(q)
      );
    });
  }, [data?.stocks, filter, search]);

  const handleOpenStock = (symbol: string) => {
    void Haptics.selectionAsync();
    router.push({ pathname: '/stock/[symbol]', params: { symbol } });
  };

  const renderStockRow = ({ item }: { item: StockSummary }) => (
    <MarketAssetRow
      item={item}
      ownedQuantity={ownedBySymbol.get(item.symbol.toUpperCase())}
      onPress={handleOpenStock}
    />
  );

  const listHeader = (
    <View>
      {/* Slim Nocturnal Session Ticker Strip */}
      {!searchOpen ? (
        <TarkkaHorizon
          session={data?.marketSession ?? 'AFTER_HOURS'}
          totalPools={data?.stocks.length ?? 0}
          onSaleCount={onSaleCount}
        />
      ) : null}

      {/* Expandable Search Input (only shown when Search icon is toggled) */}
      {searchOpen ? (
        <View className="mb-3 flex-row items-center rounded-2xl border border-hairline-bright bg-surface-subtle px-3.5 py-2.5">
          <Search size={15} color={COLORS.secondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            autoFocus
            placeholder="Search NVDA, TSLA, SPY, xStocks..."
            placeholderTextColor={COLORS.muted}
            className="ml-2.5 flex-1 font-sans text-sm text-primary"
            autoCapitalize="characters"
          />
          <Pressable
            onPress={() => {
              setSearch('');
              setSearchOpen(false);
            }}
            accessibilityLabel="Close search"
            hitSlop={10}
            className="p-1"
          >
            <X size={14} color={COLORS.secondary} />
          </Pressable>
        </View>
      ) : null}

      {/* Interactive Calibrated Spread Instrument */}
      {!searchOpen && (isLoading || (data?.stocks.length ?? 0) > 0) ? (
        isLoading ? (
          <SkeletonSpreadGauge />
        ) : (
          <SpreadRadarStrip
            stocks={data?.stocks ?? []}
            onSelectStock={handleOpenStock}
            onQuickBuy={(symbol) => openTradeSheet({ symbol, side: 'BUY' })}
          />
        )
      ) : null}

      {/* Segmented Filter Bar */}
      <View className="mb-3.5 flex-row gap-2">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.key;
          const badge = tab.key === 'ON_SALE' && onSaleCount > 0 ? ` ${onSaleCount}` : '';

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
                {badge ? (
                  <Text className="font-sans-semibold" style={{ color: COLORS.emerald }}>
                    {badge}
                  </Text>
                ) : null}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      {/* Clean Brand Header */}
      <View className="mb-1 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2.5">
          <TarkkaMark size={26} />
          <Text className="font-sans-bold text-[22px] tracking-tight text-primary">Markets</Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setSearchOpen((prev) => {
                if (prev) setSearch('');
                return !prev;
              });
            }}
            accessibilityLabel="Toggle Search"
            className="h-9 w-9 items-center justify-center rounded-full border active:scale-[0.95]"
            style={{
              backgroundColor: searchOpen ? COLORS.surfaceElevated : COLORS.surface,
              borderColor: searchOpen ? COLORS.hairlineBright : COLORS.hairline,
            }}
          >
            <Search size={15} color={searchOpen ? COLORS.primary : COLORS.secondary} />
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

      <Text className="mb-3 font-sans text-[12px] text-secondary">
        Tokenized stocks · {networkMode === 'devnet' ? 'Devnet' : 'Mainnet'}
        {data?.sampleData ? ' · Sample prices' : data?.stale ? ' · Cached prices' : ''}
      </Text>

      {isLoading ? (
        <View className="flex-1">
          {listHeader}
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </View>
      ) : isError ? (
        <View className="mt-6 items-center rounded-3xl border border-hairline bg-surface p-6">
          <TarkkaMark size={32} />
          <Text className="mt-3 font-display text-base text-primary">Unable to load markets</Text>
          <Text className="mt-1 text-center font-sans text-xs text-secondary">
            {error instanceof Error ? error.message : 'Check API connection'}
          </Text>
          <Pressable
            onPress={() => void refetch()}
            className="mt-4 rounded-xl bg-brand-emerald px-5 py-2.5 active:scale-[0.98]"
          >
            <Text className="font-sans-bold text-xs text-canvas">Retry Feed</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filteredStocks}
          keyExtractor={(item) => item.symbol}
          renderItem={renderStockRow}
          ListHeaderComponent={listHeader}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 20 }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={COLORS.emerald}
            />
          }
          ListFooterComponent={<CoinGeckoAttribution stale={data?.stale} />}
          ListEmptyComponent={
            <View className="mt-4 items-center rounded-2xl border border-hairline bg-surface p-6">
              <Text className="font-display text-sm text-primary">No matching stocks</Text>
              <Text className="mt-1 font-sans text-xs text-secondary">
                Try clearing your filter or search query.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
