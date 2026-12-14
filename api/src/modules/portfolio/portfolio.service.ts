import { Injectable, Logger } from '@nestjs/common';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { TokenMarketItem, WalletBalanceItem } from '../coingecko/coingecko.types.js';
import {
  estimateExitUsd,
  ExitGrade,
  gradeExit,
  haircutPct,
  isDeepAsset,
} from '../exit/exit-math.js';
import {
  COINGECKO_ATTRIBUTION,
  CoinGeckoAttribution,
} from '../markets/markets.service.js';
import { STOCK_CATALOG } from '../markets/stock-catalog.js';
import { DEMO_HOLDINGS } from './demo-holdings.js';
import { SeekerSgtService } from './seeker-sgt.service.js';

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

@Injectable()
export class PortfolioService {
  private readonly logger = new Logger(PortfolioService.name);
  private readonly stockMints: Set<string>;
  private readonly stockSymbols: Set<string>;

  constructor(
    private readonly coingecko: CoingeckoService,
    private readonly seekerSgt: SeekerSgtService,
  ) {
    this.stockMints = new Set(
      STOCK_CATALOG.flatMap((entry) => entry.issuers.map((issuer) => issuer.solanaMint)),
    );
    this.stockSymbols = new Set(
      STOCK_CATALOG.flatMap((entry) => [
        entry.symbol.toUpperCase(),
        ...entry.issuers.map((issuer) => issuer.tokenSymbol.toUpperCase()),
      ]),
    );
  }

  async getPortfolio(
    address: string,
    mode: 'connected' | 'demo' = 'connected',
  ): Promise<PortfolioResponse> {
    const isDemoPreview = mode === 'demo';
    const isSeekerVerified = await this.seekerSgt.isSeekerHolder(address);

    if (isDemoPreview) {
      return this.buildDemoPortfolio(address, isSeekerVerified);
    }

    const [balancesResult, pnlResult] = await Promise.all([
      this.safeGetBalances(address),
      this.safeGetPnl(address),
    ]);

    const stockRaw: WalletBalanceItem[] = [];
    const cryptoRaw: WalletBalanceItem[] = [];

    for (const item of balancesResult.items) {
      if (this.stockMints.has(item.mint) || this.stockSymbols.has(item.symbol.toUpperCase())) {
        stockRaw.push(item);
      } else {
        cryptoRaw.push(item);
      }
    }

    const nonDeepMints = cryptoRaw.map((c) => c.mint).filter((m) => m && !isDeepAsset(m));
    const marketMap = await this.safeGetTokensMultiMap(nonDeepMints);

    const tokenizedStocks: PortfolioHoldingItem[] = stockRaw.map((item) =>
      this.buildStockHolding(item),
    );
    const crypto: PortfolioHoldingItem[] = cryptoRaw
      .map((item) => this.buildCryptoHolding(item, marketMap.map.get(item.mint)))
      .sort((a, b) => b.paperValueUsd - b.trueExitUsd - (a.paperValueUsd - a.trueExitUsd));

    const allHoldings = [...tokenizedStocks, ...crypto];
    const paperTotalUsd = this.round2(
      allHoldings.reduce((sum, h) => sum + h.paperValueUsd, 0),
    );
    const trueExitTotalUsd = this.round2(
      allHoldings.reduce((sum, h) => sum + h.trueExitUsd, 0),
    );
    const illusionGapUsd = this.round2(Math.max(0, paperTotalUsd - trueExitTotalUsd));

    return {
      address,
      sampleData: this.coingecko.mockMode,
      isDemoPreview: false,
      isSeekerVerified,
      tokenizedStocks,
      crypto,
      paperTotalUsd,
      trueExitTotalUsd,
      illusionGapUsd,
      totalUsd: trueExitTotalUsd > 0 ? trueExitTotalUsd : paperTotalUsd,
      realizedPnlUsd: pnlResult.realizedPnlUsd,
      unrealizedPnlUsd: pnlResult.unrealizedPnlUsd,
      totalPnlUsd: pnlResult.totalPnlUsd,
      totalPnlPct: pnlResult.totalPnlPct,
      pnlDataStatus: pnlResult.stale ? 'unavailable' : 'provider_summary',
      stale: balancesResult.stale || pnlResult.stale || marketMap.stale,
      attribution: COINGECKO_ATTRIBUTION,
    };
  }

  private async buildDemoPortfolio(
    address: string,
    isSeekerVerified: boolean,
  ): Promise<PortfolioResponse> {
    const mints = DEMO_HOLDINGS.map((h) => h.mint);
    const marketMap = await this.safeGetTokensMultiMap(mints);

    const crypto: PortfolioHoldingItem[] = DEMO_HOLDINGS.map((holding) => {
      const market = marketMap.map.get(holding.mint);
      const priceUsd = market?.priceUsd ?? holding.fallbackPriceUsd;
      const decimals = market?.decimals ?? holding.decimals;
      const liquidityUsd =
        market?.topPool?.liquidityUsd ??
        market?.totalLiquidityUsd ??
        holding.fallbackLiquidityUsd;
      const paperValueUsd = this.round2(holding.amount * priceUsd);
      const deep = isDeepAsset(holding.mint);
      const hasPool = deep || liquidityUsd > 0;
      const trueExitUsd = deep
        ? paperValueUsd
        : this.round2(estimateExitUsd(paperValueUsd, liquidityUsd));
      const haircut = deep ? 0 : haircutPct(paperValueUsd, trueExitUsd);
      const exitGrade: ExitGrade = deep
        ? 'HEALTHY'
        : gradeExit(paperValueUsd, trueExitUsd, hasPool);

      return {
        mint: holding.mint,
        symbol: market?.symbol || holding.symbol,
        name: market?.name || holding.name,
        amount: holding.amount,
        priceUsd,
        valueUsd: paperValueUsd,
        priceChange24hPct: null,
        logoUrl: market?.imageUrl,
        decimals,
        paperValueUsd,
        trueExitUsd,
        haircutPct: haircut,
        exitGrade,
        liquidityUsd: this.round2(liquidityUsd),
        topPoolAddress: market?.topPool?.address ?? null,
      };
    }).sort((a, b) => b.paperValueUsd - b.trueExitUsd - (a.paperValueUsd - a.trueExitUsd));

    const paperTotalUsd = this.round2(crypto.reduce((s, h) => s + h.paperValueUsd, 0));
    const trueExitTotalUsd = this.round2(crypto.reduce((s, h) => s + h.trueExitUsd, 0));
    const illusionGapUsd = this.round2(Math.max(0, paperTotalUsd - trueExitTotalUsd));

    const realizedPnlUsd = 142.5;
    const unrealizedPnlUsd = this.round2(trueExitTotalUsd * 0.12);
    const totalPnlUsd = this.round2(realizedPnlUsd + unrealizedPnlUsd);
    const costBasis = Math.max(1, trueExitTotalUsd - unrealizedPnlUsd);
    const totalPnlPct = this.round2((totalPnlUsd / costBasis) * 100);

    return {
      address,
      sampleData: true,
      isDemoPreview: true,
      isSeekerVerified,
      tokenizedStocks: [],
      crypto,
      paperTotalUsd,
      trueExitTotalUsd,
      illusionGapUsd,
      totalUsd: trueExitTotalUsd,
      realizedPnlUsd,
      unrealizedPnlUsd,
      totalPnlUsd,
      totalPnlPct,
      pnlDataStatus: 'sample',
      stale: marketMap.stale,
      attribution: COINGECKO_ATTRIBUTION,
    };
  }

  private buildStockHolding(item: WalletBalanceItem): PortfolioHoldingItem {
    const paperValueUsd = this.round2(
      item.valueUsd > 0 ? item.valueUsd : item.amount * item.priceUsd,
    );
    return {
      ...item,
      decimals: 8,
      paperValueUsd,
      trueExitUsd: paperValueUsd,
      haircutPct: 0,
      exitGrade: 'HEALTHY',
      liquidityUsd: 500_000,
      topPoolAddress: null,
    };
  }

  private buildCryptoHolding(
    item: WalletBalanceItem,
    market?: TokenMarketItem,
  ): PortfolioHoldingItem {
    const priceUsd = item.priceUsd > 0 ? item.priceUsd : (market?.priceUsd ?? 0);
    const paperValueUsd = this.round2(
      item.valueUsd > 0 ? item.valueUsd : item.amount * priceUsd,
    );
    const deep = isDeepAsset(item.mint);
    const liquidityUsd = market?.topPool?.liquidityUsd ?? market?.totalLiquidityUsd ?? 0;

    if (deep) {
      return {
        ...item,
        priceUsd,
        decimals: item.mint === 'So11111111111111111111111111111111111111112' ? 9 : 6,
        paperValueUsd,
        trueExitUsd: paperValueUsd,
        haircutPct: 0,
        exitGrade: 'HEALTHY',
        liquidityUsd: this.round2(liquidityUsd),
        topPoolAddress: null,
      };
    }

    const hasPool = liquidityUsd > 0;
    const trueExitUsd = this.round2(estimateExitUsd(paperValueUsd, liquidityUsd));
    const haircut = haircutPct(paperValueUsd, trueExitUsd);

    return {
      ...item,
      priceUsd,
      decimals: market?.decimals ?? 6,
      paperValueUsd,
      trueExitUsd,
      haircutPct: haircut,
      exitGrade: gradeExit(paperValueUsd, trueExitUsd, hasPool),
      liquidityUsd: this.round2(liquidityUsd),
      topPoolAddress: market?.topPool?.address ?? null,
    };
  }

  private round2(val: number): number {
    return Number.isFinite(val) ? Number(val.toFixed(2)) : 0;
  }

  private async safeGetTokensMultiMap(
    mints: string[],
  ): Promise<{ map: Map<string, TokenMarketItem>; stale: boolean }> {
    if (mints.length === 0) {
      return { map: new Map(), stale: false };
    }
    try {
      const res = await this.coingecko.getTokensMulti(mints);
      return {
        map: new Map(res.data.map((item) => [item.mint, item])),
        stale: res.stale,
      };
    } catch (error) {
      this.logger.warn(`getTokensMulti failed in portfolio: ${String(error)}`);
      return { map: new Map(), stale: true };
    }
  }

  private async safeGetBalances(address: string): Promise<{
    items: WalletBalanceItem[];
    stale: boolean;
  }> {
    try {
      const res = await this.coingecko.getWalletBalances(address);
      return { items: res.data, stale: res.stale };
    } catch (error) {
      this.logger.warn(`Wallet balances lookup failed for ${address}: ${String(error)}`);
      return { items: [], stale: true };
    }
  }

  private async safeGetPnl(address: string): Promise<{
    totalValueUsd: number;
    realizedPnlUsd: number;
    unrealizedPnlUsd: number;
    totalPnlUsd: number;
    totalPnlPct: number | null;
    stale: boolean;
  }> {
    try {
      const res = await this.coingecko.getWalletPnl(address);
      return { ...res.data, stale: res.stale };
    } catch (error) {
      this.logger.warn(`Wallet PnL lookup failed for ${address}: ${String(error)}`);
      return {
        totalValueUsd: 0,
        realizedPnlUsd: 0,
        unrealizedPnlUsd: 0,
        totalPnlUsd: 0,
        totalPnlPct: null,
        stale: true,
      };
    }
  }
}
