import { apiRequest } from '@/services/apiClient';
import { ScanIdentifyResponse } from '@/types/api';

export interface ScanIdentifyPayload {
  barcode?: string;
  qrText?: string;
  imageBase64?: string;
  sampleBrand?: string;
}

export function identifyScannedItem(
  payload: ScanIdentifyPayload,
): Promise<ScanIdentifyResponse> {
  return apiRequest<ScanIdentifyResponse>('/scanner/identify', {
    method: 'POST',
    body: JSON.stringify(payload),
    timeoutMs: 25_000,
  });
}
