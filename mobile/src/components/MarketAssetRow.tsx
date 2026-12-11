import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';
import { TickerAvatar } from '@/components/TickerAvatar';
import { COLORS } from '@/constants/colors';
import { StockSummary } from '@/types/api';
import { formatSignedPct, formatUsd } from '@/utils/format';

interface MarketAssetRowProps {
  item: StockSummary;
  ownedQuantity?: number;
  onPress: (symbol: string) => void;
}

export function MarketAssetRow({ item, ownedQuantity, onPress }: MarketAssetRowProps) {
  const hasSpread = item.spreadPct !== null && Number.isFinite(item.spreadPct);
  const isDiscount = item.buyStatus === 'ON_SALE';
  const isMarkup = item.buyStatus === 'OVERPRICED';

  const toneColor = isDiscount
    ? COLORS.emerald
    : isMarkup
      ? COLORS.crimson
      : COLORS.secondary;

  const shortName = item.name
    .replace(/,?\s+(Corporation|Corp\.?|Inc\.?|ETF|Trust)$/i, '')
    .replace(/\.com$/i, '')
    .replace(/,\s*$/, '')
    .trim();

  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress(item.symbol);
      }}
      className="flex-row items-center justify-between rounded-2xl px-1 py-3.5 active:bg-surface"
    >
      {/* Left: Avatar + Symbol + Clean Subtitle */}
      <View className="flex-1 flex-row items-center gap-3.5 pr-3">
        <TickerAvatar symbol={item.symbol} size="md" />
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text className="font-sans-semibold text-[15px] text-primary">{item.symbol}</Text>
            {ownedQuantity && ownedQuantity > 0 ? (
              <View
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: COLORS.emeraldSoft }}
              >
                <Text
                  className="font-sans-semibold text-[11px] tabular-nums"
                  style={{ color: COLORS.emerald }}
                >
                  {ownedQuantity.toFixed(2)} sh
                </Text>
              </View>
            ) : null}
          </View>
          <Text className="mt-0.5 font-sans text-[13px] text-secondary" numberOfLines={1}>
            {shortName}
          </Text>
        </View>
      </View>

      {/* Right: Crisp Price + Clean Spread Readout */}
      <View className="items-end">
        <Text className="font-sans-semibold text-[15px] text-primary tabular-nums">
          {formatUsd(item.onchainPriceUsd)}
        </Text>
        <Text
          className="mt-0.5 font-sans-medium text-[13px] tabular-nums"
          style={{ color: hasSpread ? toneColor : COLORS.muted }}
        >
          {hasSpread ? formatSignedPct(item.spreadPct) : 'Syncing'}
        </Text>
      </View>
    </Pressable>
  );
}
