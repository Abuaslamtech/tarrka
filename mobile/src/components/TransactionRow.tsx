import * as Haptics from 'expo-haptics';
import { ArrowDownLeft, ArrowUpRight, ExternalLink } from 'lucide-react-native';
import { Linking, Pressable, Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { DevnetTradeRecord } from '@/types/api';
import { formatTradeTimestamp } from '@/utils/format';

interface TransactionRowProps {
  trade: DevnetTradeRecord;
}

export function TransactionRow({ trade }: TransactionRowProps) {
  const isBuy = trade.side === 'BUY';
  const sideColor = isBuy ? COLORS.emerald : COLORS.crimson;
  const sideBg = isBuy ? COLORS.emeraldSoft : COLORS.crimsonSoft;
  const sharesDelta = isBuy ? trade.tokenQuantity : trade.payAmount;
  const ts = formatTradeTimestamp(trade.createdAt);
  const networkLabel = trade.network === 'mainnet' ? 'Mainnet' : 'Devnet';

  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        void Linking.openURL(trade.explorerUrl);
      }}
      className="flex-row items-center justify-between rounded-2xl px-1 py-3.5 active:bg-surface"
    >
      <View className="flex-1 flex-row items-center gap-3.5 pr-3">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: sideBg }}
        >
          {isBuy ? (
            <ArrowDownLeft size={17} color={sideColor} />
          ) : (
            <ArrowUpRight size={17} color={sideColor} />
          )}
        </View>
        <View className="flex-1">
          <Text className="font-sans-semibold text-[15px] text-primary">
            {isBuy ? 'Bought' : 'Sold'} {trade.tokenSymbol}
          </Text>
          <Text className="mt-0.5 font-sans text-[13px] text-secondary tabular-nums">
            {isBuy
              ? `${trade.payAmount.toFixed(2)} ${trade.payAsset}`
              : `${sharesDelta.toFixed(4)} sh`}
            {ts ? ` · ${ts}` : ''}
          </Text>
        </View>
      </View>

      <View className="items-end">
        <Text
          className="font-sans-semibold text-[15px] tabular-nums"
          style={{ color: sideColor }}
        >
          {isBuy ? '+' : '-'}
          {sharesDelta.toFixed(4)} sh
        </Text>
        <View className="mt-0.5 flex-row items-center gap-1">
          <Text className="font-sans text-[12px] text-muted">{networkLabel} · Explorer</Text>
          <ExternalLink size={10} color={COLORS.secondary} />
        </View>
      </View>
    </Pressable>
  );
}
