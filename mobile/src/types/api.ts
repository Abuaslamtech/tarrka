export type UsMarketSession = 'OPEN' | 'AFTER_HOURS' | 'WEEKEND';
export type BuyFairPriceStatus = 'ON_SALE' | 'FAIR_PRICE' | 'OVERPRICED' | 'LIVE_QUOTE';
export type SellFairPriceStatus = 'SELL_PREMIUM' | 'FAIR_PRICE' | 'DISCOUNT_WARNING' | 'LIVE_QUOTE';
export type LiquidityGrade = 'DEEP' | 'MODERATE' | 'THIN';
export type ExitGrade = 'HEALTHY' | 'CAUTION' | 'TRAPPED' | 'NO_EXIT';
export type NetworkMode = 'devnet' | 'mainnet';

export type AlertTriggerType =
  | 'SPREAD_PCT'
  | 'TARGET_PRICE'
  | 'EXIT_BELOW_USD'
  | 'EXIT_ABOVE_USD'
  | 'LIQUIDITY_DRAIN_PCT';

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
  sampleData: boolean;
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
  sampleData: boolean;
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
  outputDecimals: number;
  outAmount: string;
  priceImpactPct: string;
  spreadPct: number | null;
  fairPriceStatus: BuyFairPriceStatus | SellFairPriceStatus;
  minReceived: string;
  quotedAt: string;
  quoteSource: 'jupiter' | 'simulation';
  rawJupiterQuote?: Record<string, unknown>;
}

export interface ExitLadderStep {
  sizeUsd: number;
  exitUsd: number;
  haircutPct: number;
  grade: ExitGrade;
}

export interface TokenInfoItem {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  imageUrl?: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  top10HolderPct: number | null;
  holderCount: number | null;
  gtScore: number | null;
}

export interface RealityCheckResponse {
  sampleData: boolean;
  checkedAt: string;
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  imageUrl?: string;
  priceUsd: number;
  liquidityUsd: number;
  poolAddress: string | null;
  dex: string | null;
  poolAgeHours: number | null;
  grade: ExitGrade;
  headline: {
    putInUsd: number;
    getBackUsd: number;
    haircutPct: number;
    source: 'jupiter' | 'estimate';
  };
  ladder: ExitLadderStep[];
  warnings: string[];
  token: TokenInfoItem;
  attribution: CoinGeckoAttribution;
}

export interface PositionExitResponse {
  quotedAt: string;
  mint: string;
  symbol: string;
  decimals: number;
  amount: number;
  paperValueUsd: number;
  trueExitUsd: number;
  haircutPct: number;
  grade: ExitGrade;
  source: 'jupiter' | 'estimate';
  liquidityUsd: number;
  rawJupiterQuote?: Record<string, unknown>;
}

export interface AlertDto {
  id: string;
  walletAddress: string;
  symbol: string;
  mint: string | null;
  tokenSymbol: string | null;
  amount: number | null;
  baselineLiquidityUsd: number | null;
  side: 'BUY' | 'SELL';
  triggerType: AlertTriggerType;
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

export interface PortfolioHoldingItem extends WalletBalanceItem {
  decimals: number;
  paperValueUsd: number;
  trueExitUsd: number;
  haircutPct: number;
  exitGrade: ExitGrade;
  liquidityUsd: number;
  topPoolAddress: string | null;
}

export interface PortfolioResponse {
  sampleData: boolean;
  address: string;
  isDemoPreview: boolean;
  isSeekerVerified: boolean;
  tokenizedStocks: PortfolioHoldingItem[];
  crypto: PortfolioHoldingItem[];
  paperTotalUsd: number;
  trueExitTotalUsd: number;
  illusionGapUsd: number;
  totalUsd: number;
  realizedPnlUsd: number;
  unrealizedPnlUsd: number;
  totalPnlUsd: number;
  totalPnlPct: number | null;
  pnlDataStatus: 'provider_summary' | 'sample' | 'unavailable';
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
