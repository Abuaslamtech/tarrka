import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function AlertsScreen() {
  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <View className="flex-1">
        <Text className="text-2xl font-bold text-primary">Deal Alerts</Text>
        <Text className="mt-1 text-sm text-secondary">
          After-hours discount &amp; sell-premium push triggers.
        </Text>
      </View>
    </SafeAreaView>
  );
}
