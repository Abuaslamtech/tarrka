import { apiRequest } from '@/services/apiClient';
import {
  ChartResponse,
  StockDetailResponse,
  StocksFeedResponse,
} from '@/types/api';

export function fetchMarketsFeed(): Promise<StocksFeedResponse> {
  return apiRequest<StocksFeedResponse>('/markets/stocks');
}

export function fetchStockDetail(symbol: string): Promise<StockDetailResponse> {
  return apiRequest<StockDetailResponse>(`/markets/stocks/${encodeURIComponent(symbol)}`);
}

export function fetchStockChart(
  symbol: string,
  range: '24H' | '7D',
): Promise<ChartResponse> {
  return apiRequest<ChartResponse>(
    `/markets/stocks/${encodeURIComponent(symbol)}/chart?range=${range}`,
  );
}
