import * as Haptics from 'expo-haptics';
import { ArrowUpRight } from 'lucide-react-native';
import { Linking, Pressable, Text, View } from 'react-native';
import { CoinGeckoMark } from '@/assets/icons/CoinGeckoMark';
import { COLORS } from '@/constants/colors';

interface CoinGeckoAttributionProps {
  stale?: boolean;
}

export function CoinGeckoAttribution({ stale = false }: CoinGeckoAttributionProps) {
  const handlePress = () => {
    void Haptics.selectionAsync();
    void Linking.openURL('https://www.coingecko.com');
  };

  return (
    <View className="mt-5 items-center py-2">
      <Pressable
        onPress={handlePress}
        accessibilityRole="link"
        accessibilityLabel="Market and wallet data powered by CoinGecko"
        className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5 active:opacity-60"
      >
        <CoinGeckoMark size={13} color={COLORS.muted} />
        <Text className="font-sans text-[12px] text-muted">
          Data powered by <Text className="font-sans-medium text-secondary">CoinGecko</Text>
        </Text>
        {stale ? (
          <Text className="font-sans-medium text-[11px] text-brand-amber">· Cached</Text>
        ) : (
          <ArrowUpRight size={11} color={COLORS.muted} />
        )}
      </Pressable>
    </View>
  );
}
