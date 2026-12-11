import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { useCreateAlert } from '@/hooks/useAlerts';

interface CreateAlertModalProps {
  visible: boolean;
  initialSymbol?: string;
  expoPushToken: string | null;
  onClose: () => void;
}

const SYMBOLS = ['NVDA', 'TSLA', 'AAPL', 'SPY', 'QQQ', 'AMZN', 'MSFT', 'COIN'] as const;
const BUY_PRESETS = ['-0.75', '-1.5', '-2.5'] as const;
const SELL_PRESETS = ['1.0', '1.5', '2.5'] as const;

export function CreateAlertModal({
  visible,
  initialSymbol = 'NVDA',
  expoPushToken,
  onClose,
}: CreateAlertModalProps) {
  const [symbol, setSymbol] = useState(initialSymbol.toUpperCase());
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [thresholdInput, setThresholdInput] = useState('-1.5');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [prevOpenKey, setPrevOpenKey] = useState('');

  const createMutation = useCreateAlert();

  const openKey = visible ? initialSymbol.toUpperCase() : '';
  if (openKey && openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    setSymbol(openKey);
    setErrorMessage(null);
  } else if (!openKey && prevOpenKey) {
    setPrevOpenKey('');
  }

  const handleSave = async () => {
    setErrorMessage(null);
    const threshold = Number(thresholdInput);
    if (!Number.isFinite(threshold)) {
      setErrorMessage('Enter a valid spread threshold percentage');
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
  const activeColor = side === 'BUY' ? COLORS.emerald : COLORS.crimson;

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
          {/* Drag Handle */}
          <View className="mb-3 items-center">
            <View className="h-1 w-10 rounded-full bg-hairline-bright" />
          </View>

          <View className="mb-5 flex-row items-center justify-between">
            <View>
              <Text className="font-sans-bold text-[18px] text-primary">Arm Spread Trigger</Text>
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
              {createMutation.isPending ? 'Signing with Wallet...' : 'Sign & Arm Trigger'}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
