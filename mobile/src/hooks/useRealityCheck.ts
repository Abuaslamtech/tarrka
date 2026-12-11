import { useMutation } from '@tanstack/react-query';
import { fetchRealityCheck } from '@/services/exitService';

export function useRealityCheck() {
  return useMutation({
    mutationFn: ({ input, sizeUsd = 100 }: { input: string; sizeUsd?: number }) =>
      fetchRealityCheck(input, sizeUsd),
  });
}
