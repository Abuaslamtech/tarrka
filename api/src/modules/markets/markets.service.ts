import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { OhlcvPoint, RwaMarketItem, SolanaPoolItem } from '../coingecko/coingecko.types.js';
import {
  BuyFairPriceStatus,
  calculateSpreadPct,
  classifyBuyStatus,
  classifyLiquidity,
  classifySellStatus,
  getUsMarketSession,
  LiquidityGrade,
  SellFairPriceStatus,
  UsMarketSession,
} from './spread-calculator.js';
import { findCatalogStock, STOCK_CATALOG, StockCatalogEntry } from './stock-catalog.js';

export interface CoinGeckoAttribution {
  text: string;
  url: string;
}

export const COINGECKO_ATTRIBUTION: CoinGeckoAttribution = {
  text: 'Powered by CoinGecko',
  url: 'https://www.coingecko.com',
};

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

export interface StockSummary {
  symbol: string;
  name: string;
  category: StockCatalogEntry['category'];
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

export interface StockDetailResponse extends StockSummary {
  sampleData: boolean;
  marketSession: UsMarketSession;
  updatedAt: string;
  stale: boolean;
  attribution: CoinGeckoAttribution;
  issuers: IssuerQuote[];
  recommendedIssuer: IssuerQuote | null;
}

export interface ChartResponse {
  symbol: string;
  range: '24H' | '7D';
  points: OhlcvPoint[];
  stale: boolean;
  attribution: CoinGeckoAttribution;
}

@Injectable()
export class MarketsService {
  private readonly logger = new Logger(MarketsService.name);

  constructor(private readonly coingecko: CoingeckoService) {}

  async getAllStocks(): Promise<StocksFeedResponse> {
    const { items: rwaItems, stale, updatedAt } = await this.safeGetRwaMarkets();

    const stocks = STOCK_CATALOG.map((entry) => {
      const matched = this.matchRwaForCatalog(entry, rwaItems);
      const primaryIssuer = entry.issuers[0];
      const onchainPriceUsd = matched?.currentPriceUsd ?? null;
      const referencePriceUsd = matched?.referencePriceUsd ?? null;
      const spreadPct = calculateSpreadPct(onchainPriceUsd, referencePriceUsd);
      const volume24hUsd = matched?.volume24hUsd ?? 0;

      return {
        symbol: entry.symbol,
        name: entry.name,
        category: entry.category,
        isEtf: entry.isEtf,
        onchainPriceUsd,
        referencePriceUsd,
        spreadPct,
        buyStatus: classifyBuyStatus(spreadPct),
        sellStatus: classifySellStatus(spreadPct),
        liquidityGrade: classifyLiquidity(volume24hUsd),
        volume24hUsd,
        priceChange24hPct: matched?.priceChange24hPct ?? null,
        primaryTokenSymbol: primaryIssuer.tokenSymbol,
        primaryMint: primaryIssuer.solanaMint,
      };
    });

    return {
      sampleData: this.coingecko.mockMode,
      marketSession: getUsMarketSession(),
      updatedAt,
      stale,
      attribution: COINGECKO_ATTRIBUTION,
      stocks,
    };
  }

  async getStockDetail(symbol: string): Promise<StockDetailResponse> {
    const entry = findCatalogStock(symbol);
    if (!entry) {
      throw new NotFoundException(`Tokenized stock "${symbol}" is not in the catalog`);
    }

    const { items: rwaItems, stale: rwaStale, updatedAt } = await this.safeGetRwaMarkets();
    const matchedRwa = this.matchRwaForCatalog(entry, rwaItems);
    const referencePriceUsd = matchedRwa?.referencePriceUsd ?? null;

    const poolResults = await Promise.allSettled(
      entry.issuers.map((issuer) => this.coingecko.getSolanaTokenPools(issuer.solanaMint)),
    );

    let anyStale = rwaStale;
    const issuers: IssuerQuote[] = entry.issuers.map((issuer, idx) => {
      const result = poolResults[idx];
      let topPool: SolanaPoolItem | undefined;
      if (result.status === 'fulfilled') {
        anyStale = anyStale || result.value.stale;
        const sortedPools = [...result.value.data].sort(
          (a, b) => b.liquidityUsd - a.liquidityUsd,
        );
        topPool = sortedPools[0];
      } else {
        this.logger.warn(
          `Pool lookup failed for ${issuer.tokenSymbol} (${issuer.solanaMint}): ${String(result.reason)}`,
        );
      }

      const rwaForIssuer = rwaItems.find(
        (item) => item.symbol === issuer.tokenSymbol.toUpperCase(),
      );
      const onchainPriceUsd = topPool?.priceUsd ?? rwaForIssuer?.currentPriceUsd ?? null;
      const issuerRefPrice = rwaForIssuer?.referencePriceUsd ?? referencePriceUsd;
      const spreadPct = calculateSpreadPct(onchainPriceUsd, issuerRefPrice);
      const liquidityUsd = topPool?.liquidityUsd ?? 0;

      return {
        issuerId: issuer.issuerId,
        issuerName: issuer.issuerName,
        tokenSymbol: issuer.tokenSymbol,
        solanaMint: issuer.solanaMint,
        decimals: issuer.decimals,
        poolAddress: topPool?.poolAddress ?? null,
        dex: topPool?.dex ?? null,
        onchainPriceUsd,
        spreadPct,
        liquidityUsd,
        liquidityGrade: classifyLiquidity(liquidityUsd),
        volume24hUsd: topPool?.volume24hUsd ?? rwaForIssuer?.volume24hUsd ?? 0,
      };
    });

    const recommendedIssuer = this.pickRecommendedIssuer(issuers);
    const activePrice = recommendedIssuer?.onchainPriceUsd ?? matchedRwa?.currentPriceUsd ?? null;
    const activeSpread =
      recommendedIssuer?.spreadPct ?? calculateSpreadPct(activePrice, referencePriceUsd);
    const activeLiquidityGrade = recommendedIssuer?.liquidityGrade ?? 'THIN';

    return {
      symbol: entry.symbol,
      name: entry.name,
      category: entry.category,
      isEtf: entry.isEtf,
      onchainPriceUsd: activePrice,
      referencePriceUsd,
      spreadPct: activeSpread,
      buyStatus: classifyBuyStatus(activeSpread),
      sellStatus: classifySellStatus(activeSpread),
      liquidityGrade: activeLiquidityGrade,
      volume24hUsd: recommendedIssuer?.volume24hUsd ?? matchedRwa?.volume24hUsd ?? 0,
      priceChange24hPct: matchedRwa?.priceChange24hPct ?? null,
      primaryTokenSymbol: recommendedIssuer?.tokenSymbol ?? entry.issuers[0].tokenSymbol,
      primaryMint: recommendedIssuer?.solanaMint ?? entry.issuers[0].solanaMint,
      sampleData: this.coingecko.mockMode,
      marketSession: getUsMarketSession(),
      updatedAt,
      stale: anyStale,
      attribution: COINGECKO_ATTRIBUTION,
      issuers,
      recommendedIssuer,
    };
  }

  async getStockChart(symbol: string, range: '24H' | '7D' = '24H'): Promise<ChartResponse> {
    const detail = await this.getStockDetail(symbol);
    const poolAddress = detail.recommendedIssuer?.poolAddress;

    if (!poolAddress) {
      return {
        symbol: detail.symbol,
        range,
        points: [],
        stale: true,
        attribution: COINGECKO_ATTRIBUTION,
      };
    }

    const timeframe = range === '7D' ? 'day' : 'hour';
    try {
      const ohlcv = await this.coingecko.getSolanaTokenOhlcv(poolAddress, timeframe);
      return {
        symbol: detail.symbol,
        range,
        points: ohlcv.data,
        stale: ohlcv.stale,
        attribution: COINGECKO_ATTRIBUTION,
      };
    } catch (error) {
      this.logger.warn(`OHLCV lookup failed for ${detail.symbol}: ${String(error)}`);
      return {
        symbol: detail.symbol,
        range,
        points: [],
        stale: true,
        attribution: COINGECKO_ATTRIBUTION,
      };
    }
  }

  private pickRecommendedIssuer(issuers: IssuerQuote[]): IssuerQuote | null {
    if (issuers.length === 0) {
      return null;
    }

    const liquidIssuers = issuers.filter((q) => q.liquidityGrade !== 'THIN');
    const candidates = liquidIssuers.length > 0 ? liquidIssuers : issuers;

    return [...candidates].sort((a, b) => {
      if (a.spreadPct !== null && b.spreadPct !== null && a.spreadPct !== b.spreadPct) {
        return a.spreadPct - b.spreadPct;
      }
      if (a.spreadPct !== null && b.spreadPct === null) return -1;
      if (a.spreadPct === null && b.spreadPct !== null) return 1;
      return b.liquidityUsd - a.liquidityUsd;
    })[0];
  }

  private matchRwaForCatalog(
    entry: StockCatalogEntry,
    rwaItems: RwaMarketItem[],
  ): RwaMarketItem | undefined {
    const tokenSymbols = new Set(entry.issuers.map((i) => i.tokenSymbol.toUpperCase()));
    return (
      rwaItems.find((item) => tokenSymbols.has(item.symbol)) ??
      rwaItems.find((item) => item.symbol === entry.symbol)
    );
  }

  private async safeGetRwaMarkets(): Promise<{
    items: RwaMarketItem[];
    stale: boolean;
    updatedAt: string;
  }> {
    try {
      const res = await this.coingecko.getRwaMarkets();
      return { items: res.data, stale: res.stale, updatedAt: res.cachedAt };
    } catch (error) {
      this.logger.warn(`RWA markets fetch failed; returning empty fallback: ${String(error)}`);
      return { items: [], stale: true, updatedAt: new Date().toISOString() };
    }
  }
}
