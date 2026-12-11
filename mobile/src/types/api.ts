export type UsMarketSession = 'OPEN' | 'AFTER_HOURS' | 'WEEKEND';
export type BuyFairPriceStatus = 'ON_SALE' | 'FAIR_PRICE' | 'OVERPRICED' | 'LIVE_QUOTE';
export type SellFairPriceStatus = 'SELL_PREMIUM' | 'FAIR_PRICE' | 'DISCOUNT_WARNING' | 'LIVE_QUOTE';
export type LiquidityGrade = 'DEEP' | 'MODERATE' | 'THIN';
export type NetworkMode = 'devnet' | 'mainnet';

export interface CoinGeckoAttribution {
  text: string;
  url: string;
}

export interface StockSummary {
  symbol: string;
  name: string;
  category: 'TECH' | 'ETF' | 'CONSUMER' | 'CRYPTO_PROXY' | 'COMMODITY';
  isEtf: boolean;
  onchainPriceUsd: number | null;
  referencePriceUsd: number | null;
  spreadPct: number | null;
  buyStatus: BuyFairPriceStatus;
  sellStatus: SellFairPriceStatus;
  liquidityGrade: LiquidityGrade;
  volume24hUsd: number;
  priceChange24hPct: number | null;
  primaryTokenSymbol: string;
  primaryMint: string;
}

export interface StocksFeedResponse {
  marketSession: UsMarketSession;
  updatedAt: string;
  stale: boolean;
  attribution: CoinGeckoAttribution;
  stocks: StockSummary[];
}

export interface IssuerQuote {
  issuerId: 'xstocks' | 'ondo';
  issuerName: string;
  tokenSymbol: string;
  solanaMint: string;
  decimals: number;
  poolAddress: string | null;
  dex: string | null;
  onchainPriceUsd: number | null;
  spreadPct: number | null;
  liquidityUsd: number;
  liquidityGrade: LiquidityGrade;
  volume24hUsd: number;
}

export interface StockDetailResponse extends StockSummary {
  marketSession: UsMarketSession;
  updatedAt: string;
  stale: boolean;
  attribution: CoinGeckoAttribution;
  issuers: IssuerQuote[];
  recommendedIssuer: IssuerQuote | null;
}

export interface OhlcvPoint {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartResponse {
  symbol: string;
  range: '24H' | '7D';
  points: OhlcvPoint[];
  stale: boolean;
  attribution: CoinGeckoAttribution;
}

export interface TradeQuoteResponse {
  symbol: string;
  tokenSymbol: string;
  side: 'BUY' | 'SELL';
  network: NetworkMode;
  payAsset: 'USDC' | 'SOL';
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  spreadPct: number | null;
  fairPriceStatus: BuyFairPriceStatus | SellFairPriceStatus;
  minReceived: string;
  rawJupiterQuote?: Record<string, unknown>;
}

export interface ScanIdentifyResponse {
  tier: 'DIRECT' | 'ETF_PROXY' | 'UNLISTED';
  detectedBrand: string;
  matchedSymbol?: string;
  proxyReason?: string;
  stockDetail?: StockDetailResponse;
}

export interface AlertDto {
  id: string;
  walletAddress: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  triggerType: 'SPREAD_PCT' | 'TARGET_PRICE';
  thresholdValue: number;
  isActive: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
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

export interface PortfolioResponse {
  address: string;
  isDemoPreview: boolean;
  isSeekerVerified: boolean;
  tokenizedStocks: WalletBalanceItem[];
  crypto: WalletBalanceItem[];
  totalUsd: number;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number;
  totalPnlUsd: number;
  totalPnlPct: number | null;
  stale: boolean;
  attribution: CoinGeckoAttribution;
}

export interface DevnetTradeRecord {
  id: string;
  symbol: string;
  tokenSymbol: string;
  side: 'BUY' | 'SELL';
  payAsset: 'USDC' | 'SOL';
  payAmount: number;
  tokenQuantity: number;
  signature: string;
  explorerUrl: string;
  memoText: string;
  network?: NetworkMode;
  createdAt: string;
}
