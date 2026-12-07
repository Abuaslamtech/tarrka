import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CoinGeckoAttribution } from '@/components/CoinGeckoAttribution';

export function MarketsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <View className="flex-1 justify-between pb-4">
        <View>
          <Text className="text-2xl font-bold text-primary">AfterHours</Text>
          <Text className="mt-1 text-sm text-secondary">
            24/7 Tokenized US Stock Fair-Price Guard
          </Text>
        </View>
        <CoinGeckoAttribution />
      </View>
    </SafeAreaView>
  );
}
