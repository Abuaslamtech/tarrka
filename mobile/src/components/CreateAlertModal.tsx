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

const SYMBOLS = ['NVDA', 'TSLA', 'AAPL', 'SPY', 'QQQ', 'AMZN'] as const;

export function CreateAlertModal({
  visible,
  initialSymbol = 'NVDA',
  expoPushToken,
  onClose,
}: CreateAlertModalProps) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [thresholdInput, setThresholdInput] = useState('-1.5');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = useCreateAlert();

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
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to create alert');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/75">
        <View className="rounded-t-3xl border-t border-hairline bg-surface-elevated px-5 pb-6 pt-4">
          <View className="mb-4 flex-row items-center justify-between">
            <Text className="text-lg font-bold text-primary">Set Deal Alert</Text>
            <Pressable
              onPress={onClose}
              className="rounded-full border border-hairline bg-surface p-2"
            >
              <X size={16} color={COLORS.secondary} />
            </Pressable>
          </View>

          <Text className="mb-2 text-xs font-semibold text-secondary">Stock</Text>
          <View className="mb-4 flex-row flex-wrap gap-2">
            {SYMBOLS.map((item) => (
              <Pressable
                key={item}
                onPress={() => setSymbol(item)}
                className={`rounded-xl border px-3 py-1.5 ${
                  symbol === item
                    ? 'border-brand-emerald bg-brand-emerald/15'
                    : 'border-hairline bg-surface'
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    symbol === item ? 'text-brand-emerald' : 'text-secondary'
                  }`}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="mb-2 text-xs font-semibold text-secondary">Trigger Type</Text>
          <View className="mb-4 flex-row gap-2">
            {(
              [
                { key: 'BUY', label: 'Buy Discount (≤ %)', defaultVal: '-1.5' },
                { key: 'SELL', label: 'Sell Premium (≥ %)', defaultVal: '1.5' },
              ] as const
            ).map((option) => (
              <Pressable
                key={option.key}
                onPress={() => {
                  setSide(option.key);
                  setThresholdInput(option.defaultVal);
                }}
                className={`flex-1 items-center rounded-xl border py-2.5 ${
                  side === option.key
                    ? 'border-brand-emerald bg-brand-emerald/15'
                    : 'border-hairline bg-surface'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    side === option.key ? 'text-brand-emerald' : 'text-secondary'
                  }`}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text className="mb-1.5 text-xs font-semibold text-secondary">
            Spread Threshold (%)
          </Text>
          <TextInput
            value={thresholdInput}
            onChangeText={setThresholdInput}
            keyboardType="numbers-and-punctuation"
            placeholder="-1.5"
            placeholderTextColor={COLORS.muted}
            className="mb-4 rounded-xl border border-hairline bg-surface px-3.5 py-3 text-base font-bold text-primary tabular-nums"
          />

          {errorMessage ? (
            <Text className="mb-3 text-xs font-semibold text-brand-crimson">{errorMessage}</Text>
          ) : null}

          <Pressable
            disabled={createMutation.isPending}
            onPress={() => void handleSave()}
            className="items-center rounded-2xl bg-brand-emerald py-4 active:scale-[0.98]"
          >
            <Text className="text-sm font-bold text-canvas">
              {createMutation.isPending ? 'Signing with Wallet...' : 'Sign & Save Deal Alert'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
