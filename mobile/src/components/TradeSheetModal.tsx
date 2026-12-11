import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpDown,
  CheckCircle2,
  ExternalLink,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SlideToTrade } from '@/components/SlideToTrade';
import { TickerAvatar } from '@/components/TickerAvatar';
import { COLORS } from '@/constants/colors';
import { useStockDetail } from '@/hooks/useMarkets';
import { useMobileWalletSession } from '@/hooks/useMobileWalletSession';
import { usePositionExit } from '@/hooks/usePositionExit';
import {
  canSubmitTrade,
  computeSellAmountFromPercent,
  ExecuteTradeResult,
  useDevnetStockBalance,
  useExecuteTrade,
  useSolBalance,
  useTradeQuote,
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

  const { data: detail } = useStockDetail(isTokenMode ? '' : (symbol ?? ''));
  const { data: devnetBalance = 0 } = useDevnetStockBalance(symbol);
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

  const positionExitQuery = usePositionExit(
    visible && !isBuy && isTokenMode ? mint : null,
    !isBuy && Number.isFinite(effectiveAmount) ? effectiveAmount : 0,
  );

  const executeMutation = useExecuteTrade();

  const hasNoSellBalance = !isBuy && availableSellBalance <= 0;
  const lowSolOnMainnetSell =
    !isBuy && networkMode === 'mainnet' && solBalance !== null && solBalance < LOW_SOL_FEE_THRESHOLD;

  const isSubmitEnabled =
    canSubmitTrade({
      side,
      amount: effectiveAmount,
      availableBalance: side === 'SELL' ? availableSellBalance : undefined,
    }) && (isBuy ? tiltEval.allowed : true);

  const tokenDecimals = isTokenMode
    ? (storeDecimals ?? positionExitQuery.data?.decimals ?? 6)
    : (detail?.recommendedIssuer?.decimals ?? 8);
  const payDecimals = payAsset === 'USDC' ? 6 : 9;
  const outDecimals = isBuy ? tokenDecimals : payDecimals;
  const outHuman = quoteQuery.data
    ? Number(quoteQuery.data.outAmount) / 10 ** outDecimals
    : 0;
  const minReceivedHuman = quoteQuery.data?.minReceived
    ? Number(quoteQuery.data.minReceived) / 10 ** outDecimals
    : null;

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

  const handleSubmit = async () => {
    if (!symbol || !isSubmitEnabled) return;
    setResult(null);

    const rawQuote =
      quoteQuery.data?.rawJupiterQuote ??
      (!isBuy && payAsset === 'USDC' ? positionExitQuery.data?.rawJupiterQuote : undefined);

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
      rawJupiterQuote: rawQuote,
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
                    backgroundColor: COLORS.emeraldDeep,
                    borderColor: COLORS.emeraldBorder,
                  }}
                >
                  <CheckCircle2 size={28} color={COLORS.emerald} />
                </View>

                <Text className="mt-4 font-display text-xl text-primary">Order Confirmed</Text>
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
                  <Text className="font-mono-bold text-base text-muted">0</Text>
                </View>

                <Text className="mt-4 font-display text-lg text-primary">
                  No {tokenSym} to sell yet
                </Text>
                <Text className="mt-1.5 text-center font-sans text-xs leading-5 text-secondary">
                  Your {networkMode === 'devnet' ? 'Devnet' : 'Mainnet'} wallet holds 0.0000{' '}
                  {tokenSym}. Buy a position first or use Demo Portfolio to preview exits.
                </Text>

                <Pressable
                  onPress={() => handleFlipSide('BUY')}
                  className="mt-6 h-13 w-full flex-row items-center justify-center gap-2 rounded-full bg-brand-emerald py-3.5 active:scale-[0.98]"
                >
                  <ArrowDownLeft size={16} color={COLORS.canvas} strokeWidth={2.5} />
                  <Text className="font-display text-sm text-canvas">
                    Buy {tokenSym} {networkMode === 'devnet' ? '($0 Gas)' : ''}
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

                  {!isBuy && isTokenMode && positionExitQuery.data ? (
                    <Text className="mt-2 font-sans-semibold text-sm text-brand-emerald tabular-nums">
                      You&apos;ll actually receive ≈ {formatUsd(positionExitQuery.data.trueExitUsd)} USDC
                    </Text>
                  ) : (
                    <View className="mt-2 flex-row items-center gap-2">
                      <Text className="font-mono text-xs text-secondary tabular-nums">
                        ≈ {quoteQuery.data ? `${outHuman.toFixed(4)} ${receiveSymbol}` : `— ${receiveSymbol}`}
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
                  )}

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
                      {quoteQuery.data?.priceImpactPct
                        ? `${(Number(quoteQuery.data.priceImpactPct) * (isTokenMode ? 100 : 1)).toFixed(2)}%`
                        : '0.00%'}
                    </Text>
                  </View>
                </View>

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
                      {result.error}
                    </Text>
                  </View>
                ) : null}

                {/* Slide-to-Trade */}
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
                  onConfirm={() => void handleSubmit()}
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
