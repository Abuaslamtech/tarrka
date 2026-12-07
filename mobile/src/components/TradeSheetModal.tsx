import * as Haptics from 'expo-haptics';
import { CheckCircle2, ExternalLink, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { FairPriceBadge } from '@/components/FairPriceBadge';
import { COLORS } from '@/constants/colors';
import { useStockDetail } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import {
  canSubmitTrade,
  computeSellAmountFromPercent,
  ExecuteTradeResult,
  useDevnetStockBalance,
  useExecuteTrade,
  useTradeQuote,
} from '@/hooks/useTrade';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';

const BUY_PRESETS = [5, 10, 25, 50] as const;
const SELL_PERCENTS = [25, 50, 75, 100] as const;

export function TradeSheetModal() {
  const visible = useTradeSheetStore((s) => s.visible);
  const symbol = useTradeSheetStore((s) => s.symbol);
  const initialSide = useTradeSheetStore((s) => s.side);
  const issuerId = useTradeSheetStore((s) => s.issuerId);
  const close = useTradeSheetStore((s) => s.close);

  const { networkMode, setNetworkMode } = useMobileWalletSession();
  const [side, setSide] = useState<'BUY' | 'SELL'>(initialSide);
  const [payAsset, setPayAsset] = useState<'USDC' | 'SOL'>('USDC');
  const [amountInput, setAmountInput] = useState('10');
  const [result, setResult] = useState<ExecuteTradeResult | null>(null);

  useEffect(() => {
    if (visible) {
      setSide(initialSide);
      setResult(null);
      setAmountInput(initialSide === 'BUY' ? '10' : '0');
    }
  }, [visible, initialSide, symbol]);

  const { data: detail } = useStockDetail(symbol ?? '');
  const { data: devnetBalance = 0 } = useDevnetStockBalance(symbol);
  const parsedAmount = Number(amountInput);

  const quoteQuery = useTradeQuote(
    visible && symbol && Number.isFinite(parsedAmount) && parsedAmount > 0
      ? {
          symbol,
          side,
          amount: parsedAmount,
          payAsset,
          network: networkMode,
          issuerId,
        }
      : null,
  );

  const executeMutation = useExecuteTrade();

  const availableSellBalance = networkMode === 'devnet' ? devnetBalance : 0;
  const isSubmitEnabled = canSubmitTrade({
    side,
    amount: parsedAmount,
    availableBalance: side === 'SELL' ? availableSellBalance : undefined,
  });

  const issuerDecimals = detail?.recommendedIssuer?.decimals ?? 8;
  const payDecimals = payAsset === 'USDC' ? 6 : 9;
  const outDecimals = side === 'BUY' ? issuerDecimals : payDecimals;
  const outHuman = quoteQuery.data
    ? Number(quoteQuery.data.outAmount) / 10 ** outDecimals
    : 0;

  const handleSubmit = async () => {
    if (!symbol || !isSubmitEnabled) return;
    setResult(null);

    const outcome = await executeMutation.mutateAsync({
      symbol,
      tokenSymbol: quoteQuery.data?.tokenSymbol ?? detail?.primaryTokenSymbol ?? `${symbol}x`,
      side,
      amount: parsedAmount,
      payAsset,
      network: networkMode,
      spreadPct: quoteQuery.data?.spreadPct ?? detail?.spreadPct ?? null,
      tokenQuantityEstimate: side === 'BUY' ? outHuman : parsedAmount,
      rawJupiterQuote: quoteQuery.data?.rawJupiterQuote,
    });

    setResult(outcome);
    if (outcome.ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  if (!visible || !symbol) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View className="flex-1 justify-end bg-black/75">
        <View className="max-h-[90%] rounded-t-3xl border-t border-hairline bg-surface-elevated px-5 pb-6 pt-4">
          <View className="mb-4 flex-row items-center justify-between">
            <View>
              <Text className="text-lg font-bold text-primary">
                {side === 'BUY' ? 'Buy' : 'Sell'} {detail?.primaryTokenSymbol ?? symbol}
              </Text>
              <Text className="text-xs text-secondary">{detail?.name ?? symbol}</Text>
            </View>
            <Pressable
              onPress={close}
              className="rounded-full border border-hairline bg-surface p-2 active:scale-[0.95]"
            >
              <X size={16} color={COLORS.secondary} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Buy / Sell Segmented Control */}
            <View className="mb-3 flex-row rounded-xl border border-hairline bg-surface p-1">
              {(['BUY', 'SELL'] as const).map((tab) => {
                const active = side === tab;
                return (
                  <Pressable
                    key={tab}
                    onPress={() => {
                      setSide(tab);
                      setResult(null);
                      setAmountInput(tab === 'BUY' ? '10' : String(availableSellBalance || 0));
                    }}
                    className={`flex-1 items-center rounded-lg py-2 ${
                      active ? 'bg-brand-emerald' : 'bg-transparent'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        active ? 'text-canvas' : 'text-secondary'
                      }`}
                    >
                      {tab}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Devnet / Mainnet Toggle */}
            <View className="mb-4 flex-row items-center justify-between rounded-xl border border-hairline bg-surface px-3 py-2.5">
              <View>
                <Text className="text-xs font-semibold text-primary">
                  {networkMode === 'devnet'
                    ? 'Sponsored Devnet Mode ($0 Gas)'
                    : 'Mainnet Jupiter Swap'}
                </Text>
                <Text className="text-[11px] text-muted">
                  {networkMode === 'devnet'
                    ? 'Real Solana Devnet Memo tx sponsored by AfterHours'
                    : 'Uses your Mainnet USDC/SOL via Jupiter v6'}
                </Text>
              </View>
              <Pressable
                onPress={() => setNetworkMode(networkMode === 'devnet' ? 'mainnet' : 'devnet')}
                className="rounded-lg border border-brand-accent/40 bg-brand-accent/15 px-2.5 py-1.5"
              >
                <Text className="text-[11px] font-bold uppercase text-brand-accent">
                  Switch
                </Text>
              </Pressable>
            </View>

            {/* Amount Input & Presets */}
            <View className="mb-3 rounded-2xl border border-hairline bg-surface p-4">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-medium text-secondary">
                  {side === 'BUY' ? `Pay (${payAsset})` : `Sell (${detail?.primaryTokenSymbol ?? symbol})`}
                </Text>
                <View className="flex-row gap-1.5">
                  {(['USDC', 'SOL'] as const).map((asset) => (
                    <Pressable
                      key={asset}
                      onPress={() => setPayAsset(asset)}
                      className={`rounded-md border px-2 py-0.5 ${
                        payAsset === asset
                          ? 'border-brand-emerald bg-brand-emerald/15'
                          : 'border-hairline bg-canvas'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          payAsset === asset ? 'text-brand-emerald' : 'text-secondary'
                        }`}
                      >
                        {asset}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <TextInput
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.muted}
                className="mt-2 text-2xl font-bold text-primary tabular-nums"
              />

              {side === 'BUY' ? (
                <View className="mt-3 flex-row gap-2">
                  {BUY_PRESETS.map((preset) => (
                    <Pressable
                      key={preset}
                      onPress={() => setAmountInput(String(preset))}
                      className="flex-1 items-center rounded-lg border border-hairline bg-canvas py-1.5 active:scale-[0.97]"
                    >
                      <Text className="text-xs font-semibold text-primary">${preset}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View className="mt-3">
                  <Text className="mb-2 text-[11px] text-muted tabular-nums">
                    Available ({networkMode}): {availableSellBalance.toFixed(4)}{' '}
                    {detail?.primaryTokenSymbol ?? symbol}
                  </Text>
                  <View className="flex-row gap-2">
                    {SELL_PERCENTS.map((pct) => (
                      <Pressable
                        key={pct}
                        disabled={availableSellBalance <= 0}
                        onPress={() =>
                          setAmountInput(
                            String(computeSellAmountFromPercent(availableSellBalance, pct)),
                          )
                        }
                        className={`flex-1 items-center rounded-lg border border-hairline py-1.5 ${
                          availableSellBalance <= 0 ? 'bg-canvas/40 opacity-50' : 'bg-canvas'
                        }`}
                      >
                        <Text className="text-xs font-semibold text-primary">
                          {pct === 100 ? 'MAX' : `${pct}%`}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>

            {/* Fair-Price & Quote Summary */}
            <View className="mb-4 rounded-2xl border border-hairline bg-surface p-4">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs text-secondary">Fair-Price Guard</Text>
                <FairPriceBadge
                  status={
                    quoteQuery.data?.fairPriceStatus ??
                    (side === 'BUY' ? detail?.buyStatus : detail?.sellStatus) ??
                    'LIVE_QUOTE'
                  }
                  spreadPct={quoteQuery.data?.spreadPct ?? detail?.spreadPct ?? null}
                />
              </View>

              <View className="mt-3 flex-row justify-between border-t border-hairline pt-2.5">
                <Text className="text-xs text-muted">Estimated Receive</Text>
                <Text className="text-xs font-bold text-primary tabular-nums">
                  {quoteQuery.data
                    ? `${outHuman.toFixed(4)} ${side === 'BUY' ? quoteQuery.data.tokenSymbol : payAsset}`
                    : '—'}
                </Text>
              </View>
            </View>

            {/* Result Banner */}
            {result ? (
              result.ok ? (
                <View className="mb-4 rounded-2xl border border-brand-emerald/40 bg-brand-emerald/15 p-3.5">
                  <View className="flex-row items-center gap-2">
                    <CheckCircle2 size={16} color={COLORS.emerald} />
                    <Text className="text-xs font-bold text-brand-emerald">
                      On-Chain Transaction Confirmed
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void Linking.openURL(result.explorerUrl)}
                    className="mt-2 flex-row items-center gap-1.5"
                  >
                    <ExternalLink size={13} color={COLORS.accent} />
                    <Text className="text-xs font-semibold text-brand-accent">
                      View on Solana Explorer ({result.signature.slice(0, 8)}...)
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View className="mb-4 rounded-2xl border border-brand-crimson/40 bg-brand-crimson/15 p-3.5">
                  <Text className="text-xs font-semibold text-brand-crimson">{result.error}</Text>
                </View>
              )
            ) : null}

            <Pressable
              disabled={!isSubmitEnabled || executeMutation.isPending}
              onPress={() => void handleSubmit()}
              className={`items-center rounded-2xl py-4 active:scale-[0.98] ${
                isSubmitEnabled ? 'bg-brand-emerald' : 'bg-surface opacity-50'
              }`}
            >
              <Text
                className={`text-sm font-bold ${
                  isSubmitEnabled ? 'text-canvas' : 'text-muted'
                }`}
              >
                {side === 'BUY'
                  ? `Confirm 1-Tap ${networkMode === 'devnet' ? 'Devnet ' : ''}Buy`
                  : availableSellBalance <= 0
                    ? 'No Balance to Sell'
                    : `Confirm 1-Tap ${networkMode === 'devnet' ? 'Devnet ' : ''}Sell`}
              </Text>
            </Pressable>

            <Text className="mt-3 text-center text-[10px] leading-4 text-muted">
              Non-custodial Solana interface. Tokenized stocks may be restricted in certain
              jurisdictions including the US.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
