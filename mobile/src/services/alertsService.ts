import { apiRequest } from '@/services/apiClient';
import { AlertDto } from '@/types/api';

export function requestAlertAuthChallenge(
  walletAddress: string,
): Promise<{ nonce: string; message: string }> {
  return apiRequest('/alerts/auth-challenge', {
    method: 'POST',
    body: JSON.stringify({ walletAddress }),
  });
}

export function createDealAlert(payload: {
  walletAddress: string;
  signatureBase58: string;
  nonce: string;
  expoPushToken: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  triggerType: 'SPREAD_PCT' | 'TARGET_PRICE';
  thresholdValue: number;
}): Promise<AlertDto> {
  return apiRequest<AlertDto>('/alerts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAlerts(walletAddress: string): Promise<{
  alerts: AlertDto[];
  limit: number | null;
  isSeekerVerified: boolean;
}> {
  return apiRequest(`/alerts?walletAddress=${encodeURIComponent(walletAddress)}`);
}

export function deleteDealAlert(params: {
  id: string;
  walletAddress: string;
  nonce: string;
  signatureBase58: string;
}): Promise<{ deleted: boolean }> {
  return apiRequest(`/alerts/${encodeURIComponent(params.id)}`, {
    method: 'DELETE',
    body: JSON.stringify({
      walletAddress: params.walletAddress,
      nonce: params.nonce,
      signatureBase58: params.signatureBase58,
    }),
  });
}

export function sendTestDealPush(params: {
  walletAddress: string;
  expoPushToken: string;
  symbol?: string;
}): Promise<{ delivered: boolean }> {
  return apiRequest('/alerts/test-push', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
