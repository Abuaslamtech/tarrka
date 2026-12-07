export interface CachedResult<T> {
  data: T;
  stale: boolean;
  cachedAt: string;
}

export interface RwaMarketItem {
  id: string;
  symbol: string;
  name: string;
  currentPriceUsd: number | null;
  referencePriceUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  priceChange24hPct: number | null;
  raw?: Record<string, unknown>;
}

export interface SolanaPoolItem {
  poolAddress: string;
  name: string;
  dex: string;
  baseTokenAddress: string;
  quoteTokenAddress: string;
  priceUsd: number;
  liquidityUsd: number;
  volume24hUsd: number;
  priceChange24hPct: number | null;
}

export interface OhlcvPoint {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface WalletBalanceItem {
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number;
  valueUsd: number;
  priceChange24hPct: number | null;
  logoUrl?: string;
}

export interface WalletPnlSummary {
  totalValueUsd: number;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number;
  totalPnlUsd: number;
  totalPnlPct: number | null;
}
