import { useMutation } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { identifyScannedItem, ScanIdentifyPayload } from '@/services/scannerService';

export function useScanner() {
  return useMutation({
    mutationFn: async (payload: ScanIdentifyPayload) => {
      const result = await identifyScannedItem(payload);
      if (result.tier !== 'UNLISTED') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      return result;
    },
  });
}
