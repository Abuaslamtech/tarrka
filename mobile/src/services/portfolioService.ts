import { apiRequest } from '@/services/apiClient';
import { PortfolioResponse } from '@/types/api';

export function fetchPortfolio(
  address: string,
  mode: 'connected' | 'demo',
): Promise<PortfolioResponse> {
  return apiRequest<PortfolioResponse>(
    `/portfolio/${encodeURIComponent(address)}?mode=${mode}`,
  );
}
