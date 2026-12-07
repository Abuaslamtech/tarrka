import { ActivityIndicator, Modal, Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';
import { useLoaderStore } from '@/store/useLoaderStore';

export function GlobalLoaderModal() {
  const visible = useLoaderStore((s) => s.visible);
  const message = useLoaderStore((s) => s.message);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/80 px-6">
        <View className="w-full max-w-xs items-center rounded-2xl border border-hairline bg-surface-elevated px-6 py-6">
          <ActivityIndicator size="large" color={COLORS.emerald} />
          <Text className="mt-4 text-center text-sm font-medium text-primary">
            {message || 'Processing...'}
          </Text>
        </View>
      </View>
    </Modal>
  );
}
