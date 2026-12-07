import { View } from 'react-native';

export function SkeletonCard() {
  return (
    <View className="mb-3 rounded-2xl border border-hairline bg-surface p-4">
      <View className="flex-row items-center justify-between">
        <View className="gap-2">
          <View className="h-4 w-20 rounded-md bg-surface-elevated" />
          <View className="h-3 w-36 rounded-md bg-surface-elevated" />
        </View>
        <View className="items-end gap-2">
          <View className="h-4 w-16 rounded-md bg-surface-elevated" />
          <View className="h-5 w-24 rounded-md bg-surface-elevated" />
        </View>
      </View>
    </View>
  );
}
