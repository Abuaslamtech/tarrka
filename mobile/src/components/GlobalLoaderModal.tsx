import { ActivityIndicator, Modal, Text, View } from 'react-native';
import { TarkkaMark } from '@/assets/icons/TarkkaMark';
import { COLORS } from '@/constants/colors';
import { useLoaderStore } from '@/store/useLoaderStore';

export function GlobalLoaderModal() {
  const visible = useLoaderStore((s) => s.visible);
  const message = useLoaderStore((s) => s.message);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: COLORS.overlay }}
      >
        <View className="w-full max-w-xs items-center rounded-3xl border border-hairline-bright bg-surface-elevated px-6 py-7">
          <View className="mb-4 items-center justify-center">
            <TarkkaMark size={36} />
          </View>
          <ActivityIndicator size="small" color={COLORS.emerald} />
          <Text className="mt-3.5 text-center font-sans-medium text-sm text-primary">
            {message || 'Confirming on Solana...'}
          </Text>
        </View>
      </View>
    </Modal>
  );
}
