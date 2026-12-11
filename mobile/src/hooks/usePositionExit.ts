import { useQuery } from '@tanstack/react-query';
import { fetchPositionExit } from '@/services/exitService';

export function usePositionExit(mint: string | null | undefined, amount: number) {
  return useQuery({
    queryKey: ['exit', 'position', mint, amount],
    queryFn: () => fetchPositionExit(mint!, amount),
    enabled: Boolean(mint && Number.isFinite(amount) && amount > 0),
    staleTime: 15_000,
  });
}
