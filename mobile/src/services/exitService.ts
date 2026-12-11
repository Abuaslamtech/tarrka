import { apiRequest } from '@/services/apiClient';
import { PositionExitResponse, RealityCheckResponse } from '@/types/api';

export function fetchRealityCheck(
  input: string,
  sizeUsd: number = 100,
): Promise<RealityCheckResponse> {
  const params = new URLSearchParams({
    input: input.trim(),
    sizeUsd: String(sizeUsd),
  });
  return apiRequest<RealityCheckResponse>(`/exit/check?${params.toString()}`, {
    timeoutMs: 12_000,
  });
}

export function fetchPositionExit(
  mint: string,
  amount: number,
): Promise<PositionExitResponse> {
  const params = new URLSearchParams({
    mint: mint.trim(),
    amount: String(amount),
  });
  return apiRequest<PositionExitResponse>(`/exit/position?${params.toString()}`, {
    timeoutMs: 10_000,
  });
}
