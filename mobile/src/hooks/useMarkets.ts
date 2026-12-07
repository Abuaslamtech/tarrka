import { useQuery } from '@tanstack/react-query';
import {
  fetchMarketsFeed,
  fetchStockChart,
  fetchStockDetail,
} from '@/services/marketsService';

export function useMarketsFeed() {
  return useQuery({
    queryKey: ['markets', 'feed'],
    queryFn: fetchMarketsFeed,
    refetchInterval: 45_000,
  });
}

export function useStockDetail(symbol: string) {
  return useQuery({
    queryKey: ['markets', 'detail', symbol.toUpperCase()],
    queryFn: () => fetchStockDetail(symbol),
    enabled: Boolean(symbol),
    refetchInterval: 30_000,
  });
}

export function useStockChart(symbol: string, range: '24H' | '7D') {
  return useQuery({
    queryKey: ['markets', 'chart', symbol.toUpperCase(), range],
    queryFn: () => fetchStockChart(symbol, range),
    enabled: Boolean(symbol),
  });
}
