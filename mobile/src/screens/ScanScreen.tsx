import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function ScanScreen() {
  return (
    <SafeAreaView className="flex-1 bg-canvas px-4 pt-3" edges={['top']}>
      <View className="flex-1">
        <Text className="text-2xl font-bold text-primary">Scan-to-Own</Text>
        <Text className="mt-1 text-sm text-secondary">
          Point camera at any brand logo, barcode, or receipt.
        </Text>
      </View>
    </SafeAreaView>
  );
}
