import { Modal, Pressable, Text, View } from 'react-native';
import { COLORS } from '@/constants/colors';

interface AppModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onClose: () => void;
}

export function AppModal({
  visible,
  title,
  message,
  confirmLabel = 'Got It',
  onClose,
}: AppModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: COLORS.overlay }}
      >
        <View className="w-full max-w-sm rounded-3xl border border-hairline-bright bg-surface-elevated p-6">
          <Text className="font-display text-lg text-primary">{title}</Text>
          <Text className="mt-2 font-sans text-sm leading-5 text-secondary">{message}</Text>
          <Pressable
            onPress={onClose}
            className="mt-6 items-center rounded-xl bg-brand-emerald py-3.5 active:scale-[0.98]"
          >
            <Text className="font-sans-bold text-sm text-canvas">{confirmLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
