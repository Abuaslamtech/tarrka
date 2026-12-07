import { Linking, Pressable, Text, View } from 'react-native';
import { CoinGeckoMark } from '@/assets/icons/CoinGeckoMark';

interface CoinGeckoAttributionProps {
  stale?: boolean;
}

export function CoinGeckoAttribution({ stale = false }: CoinGeckoAttributionProps) {
  const handlePress = () => {
    void Linking.openURL('https://www.coingecko.com');
  };

  return (
    <Pressable
      onPress={handlePress}
      className="flex-row items-center justify-between rounded-xl border border-hairline bg-surface px-3 py-2 active:opacity-80"
    >
      <View className="flex-row items-center gap-2">
        <CoinGeckoMark size={16} />
        <Text className="text-xs font-medium text-secondary">
          Market &amp; Wallet Data{' '}
          <Text className="font-semibold text-brand-emerald">Powered by CoinGecko</Text>
        </Text>
      </View>
      {stale ? (
        <Text className="text-[11px] font-medium text-brand-amber">Cached</Text>
      ) : (
        <Text className="text-[11px] font-medium text-muted">coingecko.com</Text>
      )}
    </Pressable>
  );
}
