import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';

export function PortfolioScreen() {
  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <View className="flex-1 justify-between pb-4">
        <View>
          <Text className="text-2xl font-bold text-primary">Portfolio</Text>
          <Text className="mt-1 text-sm text-secondary">
            Tokenized stocks, Solana balances &amp; live CoinGecko PnL.
          </Text>
        </View>
        <CoinGeckoAttribution />
      </View>
    </SafeAreaView>
  );
}
