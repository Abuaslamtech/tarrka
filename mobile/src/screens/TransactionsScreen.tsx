import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { ArrowLeft, History } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TransactionRow } from '@/components/TransactionRow';
import { COLORS } from '@/constants/colors';
import { usePortfolio } from '@/hooks/usePortfolio';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import { useWalletStore } from '@/store/useWalletStore';
import { DevnetTradeRecord } from '@/types/api';

type SideFilter = 'ALL' | 'BUY' | 'SELL';

export function TransactionsScreen() {
  const router = useRouter();
  const demoPreview = useWalletSheetStore((s) => s.demoPreview);
  const networkMode = useWalletStore((s) => s.networkMode);
  const { devnetTradesQuery } = usePortfolio(demoPreview);
  const [sideFilter, setSideFilter] = useState<SideFilter>('ALL');

  const trades = useMemo(
    () => devnetTradesQuery.data?.trades ?? [],
    [devnetTradesQuery.data?.trades],
  );

  const buyCount = useMemo(() => trades.filter((t) => t.side === 'BUY').length, [trades]);
  const sellCount = useMemo(() => trades.filter((t) => t.side === 'SELL').length, [trades]);

  const filteredTrades = useMemo(() => {
    if (sideFilter === 'ALL') return trades;
    return trades.filter((t) => t.side === sideFilter);
  }, [trades, sideFilter]);

  const filterTabs: { key: SideFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'All', count: trades.length },
    { key: 'BUY', label: 'Buys', count: buyCount },
    { key: 'SELL', label: 'Sells', count: sellCount },
  ];

  const renderTrade = ({ item }: { item: DevnetTradeRecord }) => <TransactionRow trade={item} />;

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'bottom']}>
      {/* Clean Top Header */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <View className="flex-1 flex-row items-center gap-3 pr-2">
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              router.back();
            }}
            accessibilityLabel="Back to Portfolio"
            className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface active:scale-[0.95]"
          >
            <ArrowLeft size={17} color={COLORS.primary} />
          </Pressable>
          <View className="flex-1">
            <Text className="font-sans-bold text-[18px] text-primary">Transactions</Text>
            <Text className="font-sans text-[13px] text-secondary" numberOfLines={1}>
              Tarkka recorded activity · may exclude wallet activity
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1.5 rounded-full bg-surface px-2.5 py-1">
          <View
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: COLORS.accent }}
          />
          <Text className="font-sans-medium text-[12px] text-secondary">
            {networkMode === 'mainnet' ? 'Mainnet' : 'Devnet'}
          </Text>
        </View>
      </View>

      <View className="flex-1 px-4 pt-1">
        {/* Filter Pills */}
        <View className="mb-3.5 flex-row gap-2">
          {filterTabs.map((tab) => {
            const active = sideFilter === tab.key;
            const badgeColor =
              tab.key === 'BUY'
                ? COLORS.emerald
                : tab.key === 'SELL'
                  ? COLORS.crimson
                  : COLORS.secondary;

            return (
              <Pressable
                key={tab.key}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSideFilter(tab.key);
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
                  {tab.count > 0 ? (
                    <Text className="font-sans-semibold" style={{ color: badgeColor }}>
                      {' '}
                      {tab.count}
                    </Text>
                  ) : null}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Transactions List */}
        <FlatList
          data={filteredTrades}
          keyExtractor={(item) => item.id}
          renderItem={renderTrade}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={devnetTradesQuery.isRefetching}
              onRefresh={() => void devnetTradesQuery.refetch()}
              tintColor={COLORS.emerald}
            />
          }
          ListEmptyComponent={
            <View className="mt-4 items-center rounded-3xl border border-hairline bg-surface-subtle px-5 py-8">
              <View
                className="mb-3 h-11 w-11 items-center justify-center rounded-full"
                style={{ backgroundColor: COLORS.surfaceElevated }}
              >
                <History size={20} color={COLORS.secondary} />
              </View>
              <Text className="font-display text-base text-primary">No transactions yet</Text>
              <Text className="mt-1 text-center font-sans text-xs leading-5 text-secondary">
                {sideFilter === 'ALL'
                  ? 'Your Devnet buy and sell orders will appear here with Solana Explorer links.'
                  : `No ${sideFilter.toLowerCase()} orders recorded yet.`}
              </Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}
