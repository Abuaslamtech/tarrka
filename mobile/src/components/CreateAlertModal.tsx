import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { useCreateAlert } from '@/hooks/useAlerts';
import { truncateAddress } from '@/utils/format';

export type TokenAlertTriggerType =
  | 'EXIT_BELOW_USD'
  | 'EXIT_ABOVE_USD'
  | 'LIQUIDITY_DRAIN_PCT';

export interface InitialTokenAlertTarget {
  mint: string;
  tokenSymbol: string;
  amount?: number;
  defaultTriggerType?: TokenAlertTriggerType;
}

interface CreateAlertModalProps {
  visible: boolean;
  initialSymbol?: string;
  initialToken?: InitialTokenAlertTarget;
  expoPushToken: string | null;
  onClose: () => void;
}

const SYMBOLS = ['NVDA', 'TSLA', 'AAPL', 'SPY', 'QQQ', 'AMZN', 'MSFT', 'COIN'] as const;
const BUY_PRESETS = ['-0.75', '-1.5', '-2.5'] as const;
const SELL_PRESETS = ['1.0', '1.5', '2.5'] as const;

const TOKEN_TRIGGER_OPTIONS: {
  key: TokenAlertTriggerType;
  label: string;
  unit: string;
  defaultThreshold: string;
}[] = [
  {
    key: 'EXIT_BELOW_USD',
    label: 'Real exit falls below $',
    unit: 'USD',
    defaultThreshold: '500',
  },
  {
    key: 'EXIT_ABOVE_USD',
    label: 'Real exit rises above $',
    unit: 'USD',
    defaultThreshold: '1500',
  },
  {
    key: 'LIQUIDITY_DRAIN_PCT',
    label: 'Pool liquidity drops by %',
    unit: '%',
    defaultThreshold: '30',
  },
];

export function CreateAlertModal({
  visible,
  initialSymbol = 'NVDA',
  initialToken,
  expoPushToken,
  onClose,
}: CreateAlertModalProps) {
  const isTokenMode = Boolean(initialToken?.mint);

  const [symbol, setSymbol] = useState(initialSymbol.toUpperCase());
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [thresholdInput, setThresholdInput] = useState('-1.5');
  const [tokenTrigger, setTokenTrigger] = useState<TokenAlertTriggerType>(
    initialToken?.defaultTriggerType ?? 'EXIT_BELOW_USD',
  );
  const [tokenAmountInput, setTokenAmountInput] = useState(
    initialToken?.amount ? String(initialToken.amount) : '',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [prevOpenKey, setPrevOpenKey] = useState('');

  const createMutation = useCreateAlert();

  const openKey = visible
    ? initialToken
      ? `token:${initialToken.mint}:${initialToken.defaultTriggerType ?? ''}:${initialToken.amount ?? ''}`
      : `stock:${initialSymbol.toUpperCase()}`
    : '';
  if (openKey && openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    setErrorMessage(null);
    if (initialToken) {
      const trig = initialToken.defaultTriggerType ?? 'EXIT_BELOW_USD';
      setTokenTrigger(trig);
      setTokenAmountInput(initialToken.amount ? String(initialToken.amount) : '');
      const meta = TOKEN_TRIGGER_OPTIONS.find((o) => o.key === trig);
      setThresholdInput(meta?.defaultThreshold ?? '30');
    } else {
      setSymbol(initialSymbol.toUpperCase());
      setSide('BUY');
      setThresholdInput('-1.5');
    }
  } else if (!openKey && prevOpenKey) {
    setPrevOpenKey('');
  }

  const handleSave = async () => {
    setErrorMessage(null);
    const threshold = Number(thresholdInput);
    if (!Number.isFinite(threshold) || (isTokenMode && threshold <= 0)) {
      setErrorMessage(
        isTokenMode
          ? 'Enter a positive threshold value'
          : 'Enter a valid spread threshold percentage',
      );
      return;
    }

    if (isTokenMode && initialToken) {
      const needsAmount =
        tokenTrigger === 'EXIT_BELOW_USD' || tokenTrigger === 'EXIT_ABOVE_USD';
      const parsedAmt = Number(tokenAmountInput);
      if (needsAmount && (!Number.isFinite(parsedAmt) || parsedAmt <= 0)) {
        setErrorMessage('Enter the token amount for this exit-value alert');
        return;
      }

      try {
        await createMutation.mutateAsync({
          expoPushToken: expoPushToken ?? 'ExponentPushToken[local-dev-placeholder]',
          symbol: initialToken.tokenSymbol.toUpperCase(),
          mint: initialToken.mint,
          tokenSymbol: initialToken.tokenSymbol.toUpperCase(),
          amount: needsAmount ? parsedAmt : undefined,
          side: 'SELL',
          triggerType: tokenTrigger,
          thresholdValue: threshold,
        });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onClose();
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Failed to create alert');
      }
      return;
    }

    try {
      await createMutation.mutateAsync({
        expoPushToken: expoPushToken ?? 'ExponentPushToken[local-dev-placeholder]',
        symbol,
        side,
        triggerType: 'SPREAD_PCT',
        thresholdValue: threshold,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to create alert');
    }
  };

  const presets = side === 'BUY' ? BUY_PRESETS : SELL_PRESETS;
  const activeColor = isTokenMode
    ? tokenTrigger === 'EXIT_ABOVE_USD'
      ? COLORS.emerald
      : COLORS.crimson
    : side === 'BUY'
      ? COLORS.emerald
      : COLORS.crimson;

  const activeTokenMeta =
    TOKEN_TRIGGER_OPTIONS.find((o) => o.key === tokenTrigger) ?? TOKEN_TRIGGER_OPTIONS[0];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        className="flex-1 justify-end"
        style={{ backgroundColor: COLORS.overlay }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="overflow-hidden bg-surface px-5 pb-7 pt-3"
          style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28 }}
        >
          <View className="mb-3 items-center">
            <View className="h-1 w-10 rounded-full bg-hairline-bright" />
          </View>

          <View className="mb-5 flex-row items-center justify-between">
            <View>
              <Text className="font-sans-bold text-[18px] text-primary">
                {isTokenMode ? 'Arm Exit Radar' : 'Arm Spread Trigger'}
              </Text>
              <Text className="mt-0.5 font-sans text-[13px] text-secondary">
                Wallet-signed · Background push
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              className="h-9 w-9 items-center justify-center rounded-full border border-hairline bg-surface-elevated active:scale-[0.94]"
            >
              <X size={16} color={COLORS.primary} />
            </Pressable>
          </View>

          {isTokenMode && initialToken ? (
            <View>
              <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-hairline bg-surface-subtle px-4 py-3">
                <Text className="font-sans-bold text-[15px] text-primary">
                  {initialToken.tokenSymbol}
                </Text>
                <Text className="font-mono text-xs text-muted">
                  {truncateAddress(initialToken.mint, 6, 4)}
                </Text>
              </View>

              <Text className="mb-2 font-sans-medium text-[12px] text-secondary">
                Trigger condition
              </Text>
              <View className="mb-4 gap-2">
                {TOKEN_TRIGGER_OPTIONS.map((opt) => {
                  const selected = tokenTrigger === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setTokenTrigger(opt.key);
                        setThresholdInput(opt.defaultThreshold);
                      }}
                      className="rounded-2xl border px-4 py-2.5 active:scale-[0.98]"
                      style={{
                        backgroundColor: selected ? COLORS.surfaceElevated : COLORS.transparent,
                        borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                      }}
                    >
                      <Text
                        className="font-sans-semibold text-[13px]"
                        style={{ color: selected ? COLORS.primary : COLORS.secondary }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {tokenTrigger !== 'LIQUIDITY_DRAIN_PCT' ? (
                <View className="mb-4">
                  <Text className="mb-2 font-sans-medium text-[12px] text-secondary">
                    Position size (tokens)
                  </Text>
                  <View className="flex-row items-center rounded-2xl border border-hairline bg-surface-subtle px-4 py-2.5">
                    <TextInput
                      value={tokenAmountInput}
                      onChangeText={setTokenAmountInput}
                      keyboardType="decimal-pad"
                      placeholder="1000000"
                      placeholderTextColor={COLORS.muted}
                      className="flex-1 font-sans-semibold text-[16px] text-primary tabular-nums"
                    />
                    <Text className="font-sans-medium text-xs text-muted">
                      {initialToken.tokenSymbol}
                    </Text>
                  </View>
                </View>
              ) : null}

              <Text className="mb-2 font-sans-medium text-[12px] text-secondary">
                Threshold ({activeTokenMeta.unit})
              </Text>
              <View className="mb-5 flex-row items-center rounded-2xl border border-hairline bg-surface-subtle px-4 py-3">
                <TextInput
                  value={thresholdInput}
                  onChangeText={setThresholdInput}
                  keyboardType="decimal-pad"
                  placeholder={activeTokenMeta.defaultThreshold}
                  placeholderTextColor={COLORS.muted}
                  className="flex-1 font-sans-bold text-[22px] text-primary tabular-nums"
                />
                <Text className="font-sans-medium text-[15px] text-muted">
                  {activeTokenMeta.unit}
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text className="mb-2 font-sans-medium text-[12px] text-secondary">Asset</Text>
              <View className="mb-4 flex-row flex-wrap gap-2">
                {SYMBOLS.map((item) => {
                  const selected = symbol === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setSymbol(item);
                      }}
                      className="rounded-full border px-4 py-1.5 active:scale-[0.96]"
                      style={{
                        backgroundColor: selected ? COLORS.surfaceElevated : COLORS.transparent,
                        borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                      }}
                    >
                      <Text
                        className="font-sans-semibold text-[13px]"
                        style={{ color: selected ? COLORS.primary : COLORS.secondary }}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mb-2 font-sans-medium text-[12px] text-secondary">Direction</Text>
              <View className="mb-4 flex-row gap-2">
                {(
                  [
                    { key: 'BUY', label: 'Buy Discount (≤ %)', defaultVal: '-1.5' },
                    { key: 'SELL', label: 'Sell Premium (≥ %)', defaultVal: '1.5' },
                  ] as const
                ).map((option) => {
                  const selected = side === option.key;
                  const optColor = option.key === 'BUY' ? COLORS.emerald : COLORS.crimson;

                  return (
                    <Pressable
                      key={option.key}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setSide(option.key);
                        setThresholdInput(option.defaultVal);
                      }}
                      className="flex-1 items-center rounded-full border py-2.5 active:scale-[0.97]"
                      style={{
                        backgroundColor: selected ? COLORS.surfaceElevated : COLORS.transparent,
                        borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                      }}
                    >
                      <Text
                        className="font-sans-semibold text-[13px]"
                        style={{ color: selected ? optColor : COLORS.secondary }}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mb-2 font-sans-medium text-[12px] text-secondary">
                Spread threshold (%)
              </Text>
              <View className="mb-3 flex-row items-center rounded-2xl border border-hairline bg-surface-subtle px-4 py-3">
                <TextInput
                  value={thresholdInput}
                  onChangeText={setThresholdInput}
                  keyboardType="numbers-and-punctuation"
                  placeholder="-1.5"
                  placeholderTextColor={COLORS.muted}
                  className="flex-1 font-sans-bold text-[22px] text-primary tabular-nums"
                />
                <Text className="font-sans-medium text-[15px] text-muted">%</Text>
              </View>

              <View className="mb-5 flex-row gap-2">
                {presets.map((preset) => {
                  const selected = thresholdInput === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setThresholdInput(preset);
                      }}
                      className="flex-1 items-center rounded-full border py-2 active:scale-[0.96]"
                      style={{
                        backgroundColor: selected ? COLORS.surfaceElevated : COLORS.transparent,
                        borderColor: selected ? COLORS.hairlineBright : COLORS.hairline,
                      }}
                    >
                      <Text
                        className="font-sans-semibold text-[13px] tabular-nums"
                        style={{ color: selected ? activeColor : COLORS.secondary }}
                      >
                        {side === 'SELL' ? `+${preset}%` : `${preset}%`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {!expoPushToken ? (
            <View
              className="mb-4 rounded-2xl border p-3"
              style={{
                backgroundColor: COLORS.amberSoft,
                borderColor: COLORS.amberBorder,
              }}
            >
              <Text className="font-sans text-[12px] leading-4 text-brand-amber">
                Remote push token unavailable on this build. Alert will be armed on-server, but
                device push requires an EAS projectId and notification permission.
              </Text>
            </View>
          ) : null}

          {errorMessage ? (
            <View
              className="mb-4 rounded-2xl border p-3"
              style={{
                backgroundColor: COLORS.crimsonSoft,
                borderColor: COLORS.crimsonBorder,
              }}
            >
              <Text className="font-sans-semibold text-xs text-brand-crimson">{errorMessage}</Text>
            </View>
          ) : null}

          <Pressable
            disabled={createMutation.isPending}
            onPress={() => void handleSave()}
            className="items-center rounded-full py-4 active:scale-[0.98]"
            style={{ backgroundColor: activeColor }}
          >
            <Text className="font-display text-sm text-canvas">
              {createMutation.isPending ? 'Signing with Wallet...' : 'Sign & Arm Alert'}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
