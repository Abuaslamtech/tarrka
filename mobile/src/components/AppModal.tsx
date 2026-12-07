import { Modal, Pressable, Text, View } from 'react-native';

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
  confirmLabel = 'OK',
  onClose,
}: AppModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/75 px-6">
        <View className="w-full max-w-sm rounded-2xl border border-hairline bg-surface-elevated p-5">
          <Text className="text-base font-bold text-primary">{title}</Text>
          <Text className="mt-2 text-sm leading-5 text-secondary">{message}</Text>
          <Pressable
            onPress={onClose}
            className="mt-5 items-center rounded-xl bg-brand-emerald py-3 active:scale-[0.98]"
          >
            <Text className="text-sm font-semibold text-canvas">{confirmLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
