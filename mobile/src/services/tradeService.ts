import { apiRequest } from '@/services/apiClient';
import { NetworkMode, TradeQuoteResponse } from '@/types/api';

export interface TradeQuoteParams {
  symbol: string;
  mint?: string;
  decimals?: number;
  side: 'BUY' | 'SELL';
  amount: number;
  payAsset: 'USDC' | 'SOL';
  network: NetworkMode;
  issuerId?: string;
}

export function fetchTradeQuote(params: TradeQuoteParams): Promise<TradeQuoteResponse> {
  return apiRequest<TradeQuoteResponse>('/trade/quote', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function buildMainnetSwap(params: {
  userPublicKey: string;
  rawJupiterQuote: Record<string, unknown>;
}): Promise<{ serializedTransactionBase64: string; lastValidBlockHeight: number }> {
  return apiRequest('/trade/build-swap', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function buildDevnetTestTx(params: {
  userPublicKey: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  amount: number;
  payAsset: 'USDC' | 'SOL';
  spreadPct?: number | null;
}): Promise<{ serializedTransactionBase64: string; memoText: string; sponsorPublicKey: string }> {
  return apiRequest('/trade/build-devnet-test', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function submitDevnetTestTx(params: {
  signedTransactionBase64: string;
  userPublicKey: string;
}): Promise<{ signature: string; explorerUrl: string; memoText: string }> {
  return apiRequest('/trade/submit-devnet-test', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
