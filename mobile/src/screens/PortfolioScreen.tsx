import { ExternalLink, Eye, ShieldCheck, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';
import { SkeletonCard } from '@/components/SkeletonCard';
import { COLORS } from '@/constants/colors';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePortfolio } from '@/hooks/usePortfolio';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';

function formatUsd(val: number): string {
  return `$${val.toFixed(2)}`;
}

export function PortfolioScreen() {
  const { publicKey, networkMode, connect, disconnect } = useMobileWalletSession();
  const openTradeSheet = useTradeSheetStore((s) => s.open);
  const [demoPreview, setDemoPreview] = useState(!publicKey);

  const { portfolioQuery, devnetTradesQuery } = usePortfolio(demoPreview);
  const portfolio = portfolioQuery.data;
  const devnetPositions = devnetTradesQuery.data?.positions ?? [];

  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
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
        {/* Header & Wallet Connect */}
        <View className="mb-4 flex-row items-center justify-between">
          <View>
            <Text className="text-2xl font-bold text-primary">Portfolio</Text>
            <Text className="mt-0.5 text-xs text-secondary">
              {publicKey
                ? `Connected: ${publicKey.slice(0, 4)}...${publicKey.slice(-4)}`
                : 'No wallet connected'}
            </Text>
          </View>

          <Pressable
            onPress={() => (publicKey ? void disconnect() : void connect())}
            className="flex-row items-center gap-2 rounded-xl border border-hairline bg-surface px-3 py-2 active:scale-[0.98]"
          >
            <Wallet size={15} color={publicKey ? COLORS.emerald : COLORS.secondary} />
            <Text className="text-xs font-semibold text-primary">
              {publicKey ? 'Disconnect' : 'Connect'}
            </Text>
          </Pressable>
        </View>

        {/* Seeker Genesis Pro Badge */}
        <View className="mb-3 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface px-4 py-3">
          <View className="flex-row items-center gap-2.5">
            <ShieldCheck
              size={18}
              color={portfolio?.isSeekerVerified ? COLORS.emerald : COLORS.accent}
            />
            <View>
              <Text className="text-xs font-bold text-primary">
                {portfolio?.isSeekerVerified
                  ? 'Seeker Genesis Pro Verified'
                  : 'Seeker Genesis Perk Preview'}
              </Text>
              <Text className="text-[11px] text-secondary">
                {portfolio?.isSeekerVerified
                  ? 'Unlimited after-hours deal alerts unlocked'
                  : 'Seeker holders unlock unlimited deal alerts'}
              </Text>
            </View>
          </View>
          <Text
            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
              portfolio?.isSeekerVerified
                ? 'bg-brand-emerald/15 text-brand-emerald'
                : 'bg-brand-accent/15 text-brand-accent'
            }`}
          >
            {portfolio?.isSeekerVerified ? 'PRO' : 'SGT'}
          </Text>
        </View>

        {/* Preview Live Mainnet Wallet Toggle */}
        <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface px-4 py-3">
          <View className="flex-1 flex-row items-center gap-2.5 pr-3">
            <Eye size={17} color={COLORS.accent} />
            <View className="flex-1">
              <Text className="text-xs font-bold text-primary">
                Preview Live Mainnet Wallet
              </Text>
              <Text className="text-[11px] text-secondary">
                Inspect live CoinGecko Wallet PnL even with a $0 test wallet
              </Text>
            </View>
          </View>
          <Switch
            value={demoPreview}
            onValueChange={setDemoPreview}
            trackColor={{ false: COLORS.hairline, true: COLORS.emerald }}
            thumbColor={COLORS.primary}
          />
        </View>

        {/* Total Value & PnL Card */}
        {portfolioQuery.isLoading ? (
          <View>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : portfolio ? (
          <View className="mb-4 rounded-2xl border border-hairline bg-surface p-4">
            <View className="flex-row items-center justify-between">
              <Text className="text-xs font-medium text-secondary">
                {portfolio.isDemoPreview ? 'Demo Mainnet Value' : 'Mainnet Value'}
              </Text>
              {portfolio.isDemoPreview ? (
                <Text className="rounded bg-brand-accent/15 px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                  LIVE DEMO PREVIEW
                </Text>
              ) : null}
            </View>
            <Text className="mt-1 text-3xl font-bold text-primary tabular-nums">
              {formatUsd(portfolio.totalUsd)}
            </Text>

            <View className="mt-4 flex-row justify-between border-t border-hairline pt-3">
              <View>
                <Text className="text-[11px] text-muted">Realized PnL</Text>
                <Text
                  className={`mt-0.5 text-sm font-bold tabular-nums ${
                    portfolio.realizedPnlUsd >= 0 ? 'text-brand-emerald' : 'text-brand-crimson'
                  }`}
                >
                  {portfolio.realizedPnlUsd >= 0 ? '+' : ''}
                  {formatUsd(portfolio.realizedPnlUsd)}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-[11px] text-muted">Unrealized PnL</Text>
                <Text
                  className={`mt-0.5 text-sm font-bold tabular-nums ${
                    portfolio.unrealizedPnlUsd >= 0 ? 'text-brand-emerald' : 'text-brand-crimson'
                  }`}
                >
                  {portfolio.unrealizedPnlUsd >= 0 ? '+' : ''}
                  {formatUsd(portfolio.unrealizedPnlUsd)}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Tokenized Stocks */}
        <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
          Tokenized Stocks
        </Text>
        {(portfolio?.tokenizedStocks.length ?? 0) === 0 ? (
          <View className="mb-4 rounded-2xl border border-hairline bg-surface p-4">
            <Text className="text-xs text-secondary">
              No Mainnet tokenized stocks in this wallet. Toggle Demo Preview above or place a $0 Devnet test order.
            </Text>
          </View>
        ) : (
          portfolio?.tokenizedStocks.map((stock) => {
            const baseSymbol = stock.symbol.replace(/(X|ON)$/i, '');
            return (
              <View
                key={stock.mint}
                className="mb-2.5 rounded-2xl border border-hairline bg-surface p-4"
              >
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-base font-bold text-primary">{stock.symbol}</Text>
                    <Text className="text-xs text-secondary tabular-nums">
                      {stock.amount.toFixed(4)} shares
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-base font-bold text-primary tabular-nums">
                      {formatUsd(stock.valueUsd)}
                    </Text>
                    <Text className="text-xs text-muted tabular-nums">
                      @ {formatUsd(stock.priceUsd)}
                    </Text>
                  </View>
                </View>

                <View className="mt-3 flex-row gap-2 border-t border-hairline pt-2.5">
                  <Pressable
                    onPress={() => openTradeSheet({ symbol: baseSymbol, side: 'BUY' })}
                    className="flex-1 items-center rounded-xl bg-brand-emerald/15 py-2 active:scale-[0.98]"
                  >
                    <Text className="text-xs font-bold text-brand-emerald">Buy More</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openTradeSheet({ symbol: baseSymbol, side: 'SELL' })}
                    className="flex-1 items-center rounded-xl border border-hairline bg-surface-elevated py-2 active:scale-[0.98]"
                  >
                    <Text className="text-xs font-bold text-primary">Sell</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}

        {/* Devnet Test Orders (isolated from Mainnet PnL) */}
        {networkMode === 'devnet' && devnetPositions.length > 0 ? (
          <View className="mb-4 mt-2">
            <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-brand-accent">
              Devnet Test Positions ($0 Gas)
            </Text>
            {devnetPositions.map((pos) => (
              <View
                key={pos.symbol}
                className="mb-2.5 rounded-2xl border border-brand-accent/30 bg-surface p-4"
              >
                <View className="flex-row items-center justify-between">
                  <View>
                    <Text className="text-base font-bold text-primary">{pos.tokenSymbol}</Text>
                    <Text className="text-xs text-secondary tabular-nums">
                      Simulated Balance: {pos.netQuantity.toFixed(4)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => openTradeSheet({ symbol: pos.symbol, side: 'SELL' })}
                    className="rounded-xl bg-brand-emerald px-3.5 py-2 active:scale-[0.98]"
                  >
                    <Text className="text-xs font-bold text-canvas">Sell</Text>
                  </Pressable>
                </View>
                <Pressable
                  onPress={() => void Linking.openURL(pos.lastExplorerUrl)}
                  className="mt-2.5 flex-row items-center gap-1.5"
                >
                  <ExternalLink size={12} color={COLORS.accent} />
                  <Text className="text-[11px] font-semibold text-brand-accent">
                    Verify Last Devnet Memo Tx
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {/* Crypto Balances */}
        {(portfolio?.crypto.length ?? 0) > 0 ? (
          <View className="mb-4">
            <Text className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
              Crypto
            </Text>
            {portfolio?.crypto.map((coin) => (
              <View
                key={coin.mint}
                className="mb-2 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface px-4 py-3"
              >
                <View>
                  <Text className="text-sm font-bold text-primary">{coin.symbol}</Text>
                  <Text className="text-xs text-secondary tabular-nums">
                    {coin.amount.toFixed(4)}
                  </Text>
                </View>
                <Text className="text-sm font-bold text-primary tabular-nums">
                  {formatUsd(coin.valueUsd)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <CoinGeckoAttribution stale={portfolio?.stale} />
      </ScrollView>
    </SafeAreaView>
  );
}
