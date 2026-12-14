import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpDown,
  CheckCircle2,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SlideToTrade } from '@/components/SlideToTrade';
import { TickerAvatar } from '@/components/TickerAvatar';
import { COLORS } from '@/constants/colors';
import { useStockDetail } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { fetchRealityCheck } from '@/services/exitService';
import { quoteAmounts } from '@/utils/quoteAmounts';
import { useWalletSheetStore } from '@/store/useWalletSheetStore';
import {
  canSubmitTrade,
  computeSellAmountFromPercent,
  ExecuteTradeResult,
  getTradeFailureGuidance,
  useDevnetStockBalance,
  useExecuteTrade,
  useSolBalance,
  useTradeQuote,
  refreshMainnetConfirmation,
} from '@/hooks/useTrade';
import { useTiltGuardStore } from '@/store/useTiltGuardStore';
import { useTradeSheetStore } from '@/store/useTradeSheetStore';
import { formatSignedPct, formatUsd } from '@/utils/format';
import { applyGasReserve, LOW_SOL_FEE_THRESHOLD } from '@/utils/gasReserve';
import { evaluateBuy } from '@/utils/tiltGuard';

const BUY_PRESETS = [5, 10, 25, 50] as const;
const SELL_PERCENTS = [25, 50, 75, 100] as const;

function formatLockCountdown(unlockAt: number, now: number): string {
  const sec = Math.max(0, Math.floor((unlockAt - now) / 1000));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = sec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${String(rem).padStart(2, '0')}s`;
  return `${rem}s`;
}

export function TradeSheetModal() {
  const router = useRouter();
  const visible = useTradeSheetStore((s) => s.visible);
  const symbol = useTradeSheetStore((s) => s.symbol);
  const initialSide = useTradeSheetStore((s) => s.side);
  const issuerId = useTradeSheetStore((s) => s.issuerId);
  const mint = useTradeSheetStore((s) => s.mint);
  const storeTokenSymbol = useTradeSheetStore((s) => s.tokenSymbol);
  const storeDecimals = useTradeSheetStore((s) => s.decimals);
  const presetPercent = useTradeSheetStore((s) => s.presetPercent);
  const holdingAmount = useTradeSheetStore((s) => s.holdingAmount);
  const close = useTradeSheetStore((s) => s.close);

  const isTokenMode = Boolean(mint);
  const { publicKey, networkMode, setNetworkMode } = useMobileWalletSession();
  const [side, setSide] = useState<'BUY' | 'SELL'>(initialSide);
  const [payAsset, setPayAsset] = useState<'USDC' | 'SOL'>('USDC');
  const [amountInput, setAmountInput] = useState('10');
  const [result, setResult] = useState<ExecuteTradeResult | null>(null);
  const [isSliding, setIsSliding] = useState(false);
  const [prevSheetKey, setPrevSheetKey] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [buyCheckSizeUsd, setBuyCheckSizeUsd] = useState(0);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const { data: detail } = useStockDetail(isTokenMode ? '' : (symbol ?? ''));
  const balanceQuery = useDevnetStockBalance(symbol);
  const devnetBalance = balanceQuery.data ?? 0;
  const sampleData = useTradeSheetStore((state) => state.sampleData);
  const openWallet = useWalletSheetStore((state) => state.open);
  const { data: solBalance = null } = useSolBalance(publicKey, networkMode);

  const tiltEnabled = useTiltGuardStore((s) => s.enabled);
  const tiltLastSells = useTiltGuardStore((s) => s.lastSells);
  const tiltBuys = useTiltGuardStore((s) => s.buys);
  const tiltDailyLossLimitUsd = useTiltGuardStore((s) => s.dailyLossLimitUsd);
  const tiltPnlBaseline = useTiltGuardStore((s) => s.pnlBaseline);
  const tiltManualLockUntil = useTiltGuardStore((s) => s.manualLockUntil);
  const currentRealizedPnlUsd = useTiltGuardStore((s) => s.currentRealizedPnlUsd);

  const availableSellBalance =
    holdingAmount !== undefined
      ? holdingAmount
      : networkMode === 'devnet'
        ? devnetBalance
        : 0;

  const sheetKey =
    visible && symbol
      ? `${symbol}-${mint ?? 'stock'}-${initialSide}-${presetPercent ?? ''}-${holdingAmount ?? ''}`
      : '';
  if (sheetKey && sheetKey !== prevSheetKey) {
    setPrevSheetKey(sheetKey);
    setPayAsset('USDC');
    setSide(initialSide);
    setResult(null);
    if (initialSide === 'BUY') {
      setAmountInput('10');
    } else if (holdingAmount !== undefined && holdingAmount > 0) {
      const pct = presetPercent ?? 100;
      setAmountInput(String(computeSellAmountFromPercent(holdingAmount, pct)));
    } else {
      setAmountInput('0');
    }
  } else if (!sheetKey && prevSheetKey) {
    setPrevSheetKey('');
  }

  const parsedRawAmount = Number(amountInput);
  const isBuy = side === 'BUY';

  const gasAdjusted =
    isBuy && payAsset === 'SOL' && solBalance !== null && Number.isFinite(parsedRawAmount)
      ? applyGasReserve(solBalance, parsedRawAmount)
      : { amount: Number.isFinite(parsedRawAmount) ? parsedRawAmount : 0, capped: false };

  const effectiveAmount = isBuy ? gasAdjusted.amount : parsedRawAmount;

  const tiltEval = isBuy
    ? evaluateBuy(
        {
          enabled: tiltEnabled,
          lastSells: tiltLastSells,
          buys: tiltBuys,
          dailyLossLimitUsd: tiltDailyLossLimitUsd,
          pnlBaseline: tiltPnlBaseline,
          manualLockUntil: tiltManualLockUntil,
        },
        {
          mint: mint ?? symbol,
          now,
          currentRealizedPnlUsd,
        },
      )
    : { allowed: true, reason: null, unlockAt: null };

  useEffect(() => {
    if (!visible || tiltEval.allowed) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [visible, tiltEval.allowed]);

  const quoteQuery = useTradeQuote(
    visible && symbol && Number.isFinite(effectiveAmount) && effectiveAmount > 0
      ? {
          symbol,
          mint,
          decimals: storeDecimals,
          side,
          amount: effectiveAmount,
          payAsset,
          network: networkMode,
          issuerId: isTokenMode ? undefined : issuerId,
        }
      : null,
  );

  useEffect(() => {
    if (!visible || !quoteQuery.dataUpdatedAt) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [visible, quoteQuery.dataUpdatedAt]);

  // Check the planned position size before a token buy. Debounce input edits so
  // each keystroke does not trigger another market-data and swap-quote request.
  const checkBuy = visible && isBuy && isTokenMode && networkMode === 'mainnet' && payAsset === 'USDC';
  useEffect(() => {
    if (!checkBuy) return;
    const timeout = setTimeout(() => {
      setBuyCheckSizeUsd(Number.isFinite(effectiveAmount) ? effectiveAmount : 0);
    }, 500);
    return () => clearTimeout(timeout);
  }, [checkBuy, effectiveAmount]);

  const buySellabilityQuery = useQuery({
    queryKey: ['exit', 'pre-buy', mint, buyCheckSizeUsd],
    queryFn: () => fetchRealityCheck(mint ?? '', buyCheckSizeUsd),
    enabled: checkBuy && buyCheckSizeUsd > 0 && buyCheckSizeUsd === effectiveAmount && Boolean(mint),
    staleTime: 0,
    retry: false,
  });
  const sellabilityMatchesCurrentSize = buyCheckSizeUsd === effectiveAmount;

  const amounts = quoteAmounts(quoteQuery.data, { side, payAsset, network: networkMode });
  const outHuman = amounts?.expected ?? 0;
  const minReceivedHuman = amounts?.minimum ?? null;
  const sampleMainnet = networkMode === 'mainnet' && (sampleData || !!detail?.sampleData);
  const executeMutation = useExecuteTrade();

  const hasNoSellBalance = !isBuy && availableSellBalance <= 0;
  const lowSolOnMainnetSell =
    !isBuy && networkMode === 'mainnet' && solBalance !== null && solBalance < LOW_SOL_FEE_THRESHOLD;

  const isSubmitEnabled =
    canSubmitTrade({
      side,
      amount: effectiveAmount,
      availableBalance: side === 'SELL' ? availableSellBalance : undefined,
    }) &&
    (!isBuy || tiltEval.allowed) &&
    !sampleMainnet &&
    Boolean(amounts) &&
    !quoteQuery.isError &&
    (networkMode !== 'mainnet' || Boolean(quoteQuery.data?.rawJupiterQuote)) &&
    !quoteQuery.isFetching &&
    (networkMode === 'devnet' || now - quoteQuery.dataUpdatedAt <= 20_000);

  const quoteAgeSeconds = quoteQuery.dataUpdatedAt
    ? Math.max(0, Math.floor((now - quoteQuery.dataUpdatedAt) / 1000))
    : null;
  const quoteIsStale = quoteAgeSeconds !== null && now - quoteQuery.dataUpdatedAt > 20_000;

  const activeSpread = isTokenMode ? null : (quoteQuery.data?.spreadPct ?? detail?.spreadPct ?? null);
  const spreadIsDiscount = activeSpread !== null && activeSpread <= -0.35;
  const spreadIsMarkup = activeSpread !== null && activeSpread >= 0.75;
  const spreadColor = spreadIsDiscount
    ? COLORS.emerald
    : spreadIsMarkup
      ? COLORS.crimson
      : COLORS.secondary;

  const sideColor = isBuy ? COLORS.emerald : COLORS.crimson;
  const sideSoft = isBuy ? COLORS.emeraldSoft : COLORS.crimsonSoft;
  const sideBorder = isBuy ? COLORS.emeraldBorder : COLORS.crimsonBorder;

  const handleFlipSide = (nextSide?: 'BUY' | 'SELL') => {
    const target = nextSide ?? (isBuy ? 'SELL' : 'BUY');
    void Haptics.selectionAsync();
    setSide(target);
    setResult(null);
    setAmountInput(target === 'BUY' ? '10' : String(availableSellBalance || 0));
  };

  const handleSubmit = async (submittedAt: number) => {
    if (!symbol || !isSubmitEnabled) return;
    setResult(null);

    if (networkMode === 'mainnet' && submittedAt - quoteQuery.dataUpdatedAt > 20_000) {
      void quoteQuery.refetch();
      return;
    }
    const outcome = await executeMutation.mutateAsync({
      symbol,
      mint,
      tokenSymbol:
        quoteQuery.data?.tokenSymbol ??
        storeTokenSymbol ??
        detail?.primaryTokenSymbol ??
        `${symbol}x`,
      side,
      amount: effectiveAmount,
      payAsset,
      network: networkMode,
      spreadPct: activeSpread,
      tokenQuantityEstimate: isBuy ? outHuman : effectiveAmount,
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

  const tokenSym =
    quoteQuery.data?.tokenSymbol ??
    storeTokenSymbol ??
    detail?.issuers.find((item) => item.issuerId === issuerId)?.tokenSymbol ??
    detail?.primaryTokenSymbol ??
    `${symbol}x`;
  const receiveSymbol = isBuy ? tokenSym : payAsset;
  const fromSymbol = isBuy ? payAsset : tokenSym;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable
        onPress={close}
        className="flex-1 justify-end"
        style={{ backgroundColor: COLORS.overlay }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="max-h-[88%] overflow-hidden bg-surface px-5 pb-7 pt-3"
          style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
        >
          {/* Drag Handle */}
          <View className="mb-3 items-center">
            <View className="h-1 w-10 rounded-full bg-hairline-bright" />
          </View>

          {/* Header */}
          <View className="mb-5 flex-row items-center justify-between">
            <View className="flex-row items-center gap-3">
              <TickerAvatar
                symbol={symbol}
                category={isTokenMode ? undefined : detail?.category}
                size="md"
              />
              <View>
                <Text className="font-display text-lg text-primary">
                  {isBuy ? 'Buy' : 'Sell'} {tokenSym}
                </Text>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setNetworkMode(networkMode === 'devnet' ? 'mainnet' : 'devnet');
                  }}
                  className="mt-0.5 flex-row items-center gap-1.5"
                >
                  <View
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        networkMode === 'devnet' ? COLORS.accent : COLORS.emerald,
                    }}
                  />
                  <Text className="font-mono text-[10px] uppercase tracking-wider text-secondary">
                    {networkMode === 'devnet' ? 'Devnet · $0 Gas' : 'Mainnet · Jupiter'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View className="flex-row items-center gap-2">
              {!result?.ok ? (
                <Pressable
                  onPress={() => handleFlipSide()}
                  accessibilityLabel={isBuy ? 'Switch to Sell' : 'Switch to Buy'}
                  className="h-9 w-9 items-center justify-center rounded-full border border-hairline-bright bg-surface active:scale-[0.94]"
                >
                  <ArrowUpDown size={14} color={COLORS.secondary} />
                </Pressable>
              ) : null}

              <Pressable
                onPress={close}
                accessibilityLabel="Close Trade Sheet"
                className="h-9 w-9 items-center justify-center rounded-full border border-hairline-bright bg-surface active:scale-[0.94]"
              >
                <X size={15} color={COLORS.primary} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} scrollEnabled={!isSliding}>
            {/* State 1: Confirmed Receipt */}
            {result?.ok ? (
              <View className="items-center py-2">
                <View
                  className="h-14 w-14 items-center justify-center rounded-full border"
                  style={{
                    backgroundColor:
                      result.confirmation === 'pending' ? COLORS.amberSoft : COLORS.emeraldDeep,
                    borderColor:
                      result.confirmation === 'pending' ? COLORS.amberBorder : COLORS.emeraldBorder,
                  }}
                >
                  {result.confirmation === 'pending' ? (
                    <AlertTriangle size={25} color={COLORS.amber} />
                  ) : (
                    <CheckCircle2 size={28} color={COLORS.emerald} />
                  )}
                </View>

                <Text className="mt-4 font-display text-xl text-primary">
                  {result.confirmation === 'pending'
                    ? 'Submitted · not yet confirmed'
                    : 'Order Confirmed'}
                </Text>
                {result.confirmation === 'pending' ? (
                  <Text className="mt-1 text-center font-sans text-xs leading-5 text-secondary">
                    The wallet returned a signature, but Tarkka has not found confirmation yet.
                    Check its status before trying again.
                  </Text>
                ) : null}
                <Text className="mt-1 font-mono text-xs text-secondary">
                  {fromSymbol} → {receiveSymbol} ·{' '}
                  {networkMode === 'devnet' ? 'Devnet' : 'Mainnet'}
                </Text>

                <View className="mt-5 w-full gap-2.5 px-1 py-2">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-muted">Route</Text>
                    <Text className="font-mono text-xs text-primary">
                      {networkMode === 'devnet' ? 'Sponsored Devnet Memo' : 'Jupiter Swap'}
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-muted">Signature</Text>
                    <Text className="font-mono text-xs text-secondary">
                      {result.signature.slice(0, 10)}...{result.signature.slice(-6)}
                    </Text>
                  </View>
                </View>

                {!isBuy ? (
                  <Pressable
                    onPress={() => {
                      void Haptics.selectionAsync();
                      close();
                      router.navigate('/park');
                    }}
                    className="mt-4 w-full items-center justify-center rounded-full border border-hairline-bright bg-surface-elevated py-3.5 active:scale-[0.97]"
                  >
                    <Text className="font-sans-semibold text-xs text-brand-emerald">
                      Park it in tokenized stocks →
                    </Text>
                  </Pressable>
                ) : null}

                <View className="mt-3 w-full flex-row gap-3">
                  {result.confirmation === 'pending' && networkMode === 'mainnet' ? (
                    <Pressable
                      disabled={checkingStatus}
                      onPress={async () => {
                        setCheckingStatus(true);
                        const refreshed = await refreshMainnetConfirmation(result.signature);
                        setResult(refreshed);
                        if (refreshed.ok && refreshed.confirmation === 'confirmed') {
                          if (isBuy) {
                            useTiltGuardStore.getState().recordBuy();
                          } else if (mint) {
                            useTiltGuardStore.getState().recordSell(mint);
                          }
                        }
                        setCheckingStatus(false);
                      }}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface py-3.5 active:scale-[0.97]"
                    >
                      <RefreshCw size={14} color={COLORS.primary} />
                      <Text className="font-display text-xs text-primary">
                        {checkingStatus ? 'Checking…' : 'Check status'}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => void Linking.openURL(result.explorerUrl)}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-hairline-bright bg-surface py-3.5 active:scale-[0.97]"
                  >
                    <ExternalLink size={14} color={COLORS.primary} />
                    <Text className="font-display text-xs text-primary">Explorer</Text>
                  </Pressable>

                  <Pressable
                    onPress={close}
                    className="flex-1 items-center justify-center rounded-full bg-brand-emerald py-3.5 active:scale-[0.97]"
                  >
                    <Text className="font-display text-xs text-canvas">Done</Text>
                  </Pressable>
                </View>
              </View>
            ) : hasNoSellBalance ? (
              <View className="items-center px-2 py-4">
                <View className="h-14 w-14 items-center justify-center rounded-full border border-hairline-bright bg-surface">
                  <Wallet size={22} color={COLORS.secondary} />
                </View>

                <Text className="mt-4 font-display text-lg text-primary">
                  {!publicKey ? 'Wallet disconnected'
                    : networkMode === 'devnet' && balanceQuery.isLoading ? 'Checking your balance…'
                    : 'No available position'}
                </Text>
                <Text className="mt-1.5 text-center font-sans text-xs leading-5 text-secondary">
                  {!publicKey ? `Connect a wallet to sell ${tokenSym}.`
                    : networkMode === 'devnet' && balanceQuery.isSuccess
                      ? `No ${tokenSym} in your Devnet orders.`
                      : `Check your ${tokenSym} balance in Portfolio.`}
                </Text>

                <Pressable
                  onPress={() => {
                    if (publicKey) handleFlipSide('BUY');
                    else {
                      close();
                      openWallet();
                    }
                  }}
                  className="mt-6 h-13 w-full flex-row items-center justify-center gap-2 rounded-full bg-brand-emerald py-3.5 active:scale-[0.98]"
                >
                  <ArrowDownLeft size={16} color={COLORS.canvas} strokeWidth={2.5} />
                  <Text className="font-display text-sm text-canvas">
                    {publicKey ? `Buy ${tokenSym}` : 'Connect wallet'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setNetworkMode(networkMode === 'devnet' ? 'mainnet' : 'devnet');
                  }}
                  className="mt-3 py-2 active:opacity-60"
                >
                  <Text className="font-mono text-[11px] text-secondary">
                    Switch to {networkMode === 'devnet' ? 'Mainnet' : 'Devnet'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View>
                {/* Amount Stage */}
                <View className="items-center py-2">
                  <View className="flex-row items-baseline justify-center">
                    {isBuy && payAsset === 'USDC' ? (
                      <Text className="mr-1 font-mono-bold text-3xl text-muted">$</Text>
                    ) : null}
                    <TextInput
                      value={amountInput}
                      onChangeText={setAmountInput}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={COLORS.muted}
                      className="min-w-[80px] text-center font-mono-bold text-5xl text-primary tabular-nums"
                    />
                    {!isBuy || payAsset === 'SOL' ? (
                      <Text className="ml-1.5 font-mono-bold text-lg text-muted">
                        {isBuy ? 'SOL' : tokenSym}
                      </Text>
                    ) : null}
                  </View>

                  <View className="mt-2 flex-row flex-wrap items-center justify-center gap-2">
                      <Text className="font-sans-semibold text-sm text-brand-emerald tabular-nums">
                        Estimated receive {amounts ? outHuman.toFixed(4) : '—'} {receiveSymbol}
                      </Text>
                      {activeSpread !== null ? (
                        <View className="flex-row items-center gap-1">
                          <ShieldCheck size={12} color={spreadColor} />
                          <Text
                            className="font-mono-bold text-[11px] tabular-nums"
                            style={{ color: spreadColor }}
                          >
                            {formatSignedPct(activeSpread)}
                          </Text>
                        </View>
                      ) : null}
                  </View>

                  {gasAdjusted.capped ? (
                    <Text className="mt-1 font-sans-medium text-[11px] text-brand-amber">
                      Kept 0.015 SOL for fees (using {gasAdjusted.amount} SOL)
                    </Text>
                  ) : null}

                  {!isBuy ? (
                    <Text className="mt-1 font-mono text-[10px] text-muted tabular-nums">
                      Available: {availableSellBalance.toFixed(4)} {tokenSym}
                    </Text>
                  ) : null}
                </View>

                {/* Quick Amount Presets */}
                <View className="mt-4 flex-row gap-2">
                  {isBuy
                    ? BUY_PRESETS.map((preset) => {
                        const selected = amountInput === String(preset);
                        return (
                          <Pressable
                            key={preset}
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setAmountInput(String(preset));
                            }}
                            className="flex-1 items-center rounded-full border py-2 active:scale-[0.96]"
                            style={{
                              backgroundColor: selected
                                ? COLORS.surfaceElevated
                                : COLORS.transparent,
                              borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                            }}
                          >
                            <Text
                              className="font-mono-bold text-xs"
                              style={{ color: selected ? COLORS.primary : COLORS.secondary }}
                            >
                              {payAsset === 'USDC' ? `$${preset}` : `${preset} SOL`}
                            </Text>
                          </Pressable>
                        );
                      })
                    : SELL_PERCENTS.map((pct) => {
                        const targetAmount = computeSellAmountFromPercent(
                          availableSellBalance,
                          pct,
                        );
                        const selected =
                          availableSellBalance > 0 && amountInput === String(targetAmount);
                        return (
                          <Pressable
                            key={pct}
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setAmountInput(String(targetAmount));
                            }}
                            className="flex-1 items-center rounded-full border py-2 active:scale-[0.96]"
                            style={{
                              backgroundColor: selected
                                ? COLORS.surfaceElevated
                                : COLORS.transparent,
                              borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                            }}
                          >
                            <Text
                              className="font-mono-bold text-xs"
                              style={{ color: selected ? COLORS.primary : COLORS.secondary }}
                            >
                              {pct === 100 ? 'MAX' : `${pct}%`}
                            </Text>
                          </Pressable>
                        );
                      })}
                </View>

                {/* Order Telemetry */}
                <View className="my-5 gap-3 px-1">
                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-muted">Quote status</Text>
                    {quoteQuery.isError ? (
                      <Pressable onPress={() => void quoteQuery.refetch()}>
                        <Text className="font-sans text-xs text-brand-amber">Quote failed · retry</Text>
                      </Pressable>
                    ) : networkMode === 'devnet' && amounts ? (
                      <Text className="font-mono text-xs text-secondary">Devnet preview</Text>
                    ) : quoteQuery.isFetching ? (
                      <Text className="font-mono text-xs text-brand-amber">Refreshing…</Text>
                    ) : quoteQuery.data ? (
                      <Pressable onPress={() => void quoteQuery.refetch()} disabled={quoteQuery.isFetching}>
                        <Text
                          className="font-mono text-xs tabular-nums"
                          style={{ color: quoteIsStale ? COLORS.amber : COLORS.emerald }}
                        >
                          {quoteIsStale ? 'Expired · tap to refresh' : `Fresh · ${quoteAgeSeconds ?? 0}s`}
                        </Text>
                      </Pressable>
                    ) : (
                      <Text className="font-mono text-xs text-muted">
                        {effectiveAmount > 0 ? 'Getting quote…' : 'Enter an amount'}
                      </Text>
                    )}
                  </View>
                  {quoteQuery.isError && networkMode === 'mainnet' ? (
                    <Text className="-mt-2 font-sans text-[10px] leading-4 text-brand-amber">
                      {quoteQuery.error instanceof Error
                        ? quoteQuery.error.message
                        : 'The quote request failed. Refresh and try again.'}
                    </Text>
                  ) : null}

                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-muted">
                      {isBuy ? 'Pay with' : 'Receive in'}
                    </Text>
                    <View className="flex-row gap-1.5">
                      {(['USDC', 'SOL'] as const).map((asset) => {
                        const active = payAsset === asset;
                        return (
                          <Pressable
                            key={asset}
                            onPress={() => {
                              void Haptics.selectionAsync();
                              setPayAsset(asset);
                            }}
                            className="rounded-full border px-2.5 py-0.5"
                            style={{
                              backgroundColor: active ? COLORS.surfaceElevated : COLORS.transparent,
                              borderColor: active ? COLORS.hairlineBright : COLORS.hairline,
                            }}
                          >
                            <Text
                              className="font-mono-bold text-[10px]"
                              style={{ color: active ? COLORS.primary : COLORS.muted }}
                            >
                              {asset}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-muted">Min. Received</Text>
                    <Text className="font-mono text-xs text-secondary tabular-nums">
                      {minReceivedHuman !== null && Number.isFinite(minReceivedHuman)
                        ? `${minReceivedHuman.toFixed(4)} ${receiveSymbol}`
                        : '—'}
                    </Text>
                  </View>

                  <View className="flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-muted">Price Impact</Text>
                    <Text className="font-mono text-xs text-secondary tabular-nums">
                      {networkMode === 'devnet' ? 'Simulated' : quoteQuery.data?.priceImpactPct
                        ? `${(Number(quoteQuery.data.priceImpactPct) * 100).toFixed(2)}%`
                        : '—'}
                    </Text>
                  </View>

                  {networkMode === 'mainnet' ? (
                    <>
                      <View className="flex-row items-center justify-between">
                        <Text className="font-sans text-xs text-muted">Swap costs</Text>
                        <Text className="font-mono text-right text-xs text-secondary">
                          Reflected in quoted output
                        </Text>
                      </View>
                      <View className="flex-row items-center justify-between">
                        <Text className="font-sans text-xs text-muted">Network fee</Text>
                        <Text className="font-mono text-right text-xs text-secondary">
                          Not in receive amount · check approval prompt
                        </Text>
                      </View>
                    </>
                  ) : null}
                </View>

                {/* Position-sized sellability check before buying an on-chain token. */}
                {isBuy && isTokenMode && networkMode === 'mainnet' ? (
                  <View
                    className="mb-3 rounded-2xl border p-3.5"
                    style={{
                      backgroundColor: COLORS.surfaceElevated,
                      borderColor: buySellabilityQuery.data?.grade === 'NO_EXIT'
                        ? COLORS.crimsonBorder
                        : buySellabilityQuery.data?.grade === 'TRAPPED'
                          ? COLORS.amberBorder
                          : COLORS.hairlineBright,
                    }}
                  >
                    <View className="flex-row items-center justify-between">
                      <Text className="font-sans-semibold text-xs text-primary">
                        Sellability check ·{' '}
                        {payAsset === 'USDC'
                          ? `${formatUsd(effectiveAmount)} buy`
                          : `${effectiveAmount} SOL buy`}
                      </Text>
                      {checkBuy && (buySellabilityQuery.isFetching || !sellabilityMatchesCurrentSize) ? (
                        <Text className="font-mono text-[10px] text-brand-amber">Checking…</Text>
                      ) : null}
                    </View>
                    {payAsset !== 'USDC' ? (
                      <Text className="mt-1.5 font-sans text-[11px] leading-4 text-secondary">
                        Switch to USDC to check the planned dollar size. SOL buys are not converted
                        here.
                      </Text>
                    ) : buySellabilityQuery.data && sellabilityMatchesCurrentSize ? (
                      <>
                        <Text
                          className="mt-1.5 font-sans text-[11px] leading-4"
                          style={{
                            color:
                              buySellabilityQuery.data.grade === 'NO_EXIT'
                                ? COLORS.crimson
                                : buySellabilityQuery.data.grade === 'TRAPPED'
                                  ? COLORS.amber
                                  : COLORS.secondary,
                          }}
                        >
                          {buySellabilityQuery.data.headline.source === 'jupiter'
                            ? `Round-trip route quote: ${formatUsd(buySellabilityQuery.data.headline.getBackUsd)}`
                            : `Modeled exit estimate: ${formatUsd(buySellabilityQuery.data.headline.getBackUsd)} · no live route quote`}
                          {buySellabilityQuery.data.warnings.length
                            ? ` · ${buySellabilityQuery.data.warnings[0]}`
                            : ''}
                        </Text>
                        <Text className="mt-1 font-sans text-[10px] leading-4 text-muted">
                          Checked{' '}
                          {Math.max(
                            0,
                            Math.floor(
                              (now - Date.parse(buySellabilityQuery.data.checkedAt)) / 1000,
                            ),
                          )}
                          s ago. A current route cannot guarantee a future sale.
                        </Text>
                      </>
                    ) : buySellabilityQuery.isError && sellabilityMatchesCurrentSize ? (
                      <Text className="mt-1.5 font-sans text-[11px] leading-4 text-brand-amber">
                        Sellability could not be verified. Review the token carefully before buying.
                      </Text>
                    ) : (
                      <Text className="mt-1.5 font-sans text-[11px] leading-4 text-secondary">
                        Checking whether a route exists for this amount…
                      </Text>
                    )}
                  </View>
                ) : null}

                {/* Low SOL warning on Mainnet SELL */}
                {lowSolOnMainnetSell ? (
                  <View
                    className="mb-3 flex-row items-center gap-2 rounded-2xl border p-3"
                    style={{
                      backgroundColor: COLORS.amberSoft,
                      borderColor: COLORS.amberBorder,
                    }}
                  >
                    <AlertTriangle size={14} color={COLORS.amber} />
                    <Text className="flex-1 font-sans text-xs text-brand-amber">
                      Low SOL balance (&lt; 0.005 SOL) — make sure you have enough SOL for gas.
                    </Text>
                  </View>
                ) : null}

                {/* TiltGuard Buy Block Banner */}
                {isBuy && !tiltEval.allowed ? (
                  <View
                    className="mb-4 flex-row items-center gap-2.5 rounded-2xl border p-3.5"
                    style={{
                      backgroundColor: COLORS.amberSoft,
                      borderColor: COLORS.amberBorder,
                    }}
                  >
                    <Lock size={15} color={COLORS.amber} />
                    <View className="flex-1">
                      <Text className="font-sans-semibold text-xs text-brand-amber">
                        {tiltEval.reason}
                      </Text>
                      {tiltEval.unlockAt ? (
                        <Text className="mt-0.5 font-mono text-[11px] text-secondary tabular-nums">
                          Unlocks in {formatLockCountdown(tiltEval.unlockAt, now)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}

                {/* Error Banner */}
                {result && !result.ok ? (
                  <View
                    className="mb-4 rounded-2xl border p-3.5"
                    style={{
                      backgroundColor: COLORS.crimsonSoft,
                      borderColor: COLORS.crimsonBorder,
                    }}
                  >
                    <Text className="font-sans-semibold text-xs text-brand-crimson">
                      {getTradeFailureGuidance(result.error).title}
                    </Text>
                    <Text className="mt-1 font-sans text-[11px] leading-4 text-secondary">
                      {getTradeFailureGuidance(result.error).nextStep}
                    </Text>
                    <Text className="mt-1 font-mono text-[10px] leading-4 text-muted">
                      {result.error}
                    </Text>
                    {result.signature && result.explorerUrl ? (
                      <Pressable
                        onPress={() => void Linking.openURL(result.explorerUrl!)}
                        className="mt-2 flex-row items-center gap-1.5"
                      >
                        <ExternalLink size={12} color={COLORS.primary} />
                        <Text className="font-sans-medium text-[11px] text-primary">
                          Inspect transaction before retrying
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {sampleMainnet && (
                  <Text className="mb-2 text-center font-sans text-xs text-brand-amber">
                    Sample data · switch to Devnet to simulate a trade.
                  </Text>
                )}
                <SlideToTrade
                  label={
                    isBuy && !tiltEval.allowed
                      ? 'TiltGuard Locked'
                      : isBuy
                        ? `Slide to ${networkMode === 'devnet' ? 'Devnet ' : ''}Buy ${tokenSym}`
                        : `Slide to ${networkMode === 'devnet' ? 'Devnet ' : ''}Sell ${tokenSym}`
                  }
                  accentColor={sideColor}
                  softColor={sideSoft}
                  borderColor={sideBorder}
                  disabled={!isSubmitEnabled || executeMutation.isPending}
                  loading={executeMutation.isPending}
                  onSlideStateChange={setIsSliding}
                  onConfirm={() => void handleSubmit(Date.now())}
                />

                <Text className="mt-3 text-center font-sans text-[10px] leading-4 text-muted">
                  Non-custodial Solana interface. Keep 0.015 SOL reserved so you can always exit.
                </Text>
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
