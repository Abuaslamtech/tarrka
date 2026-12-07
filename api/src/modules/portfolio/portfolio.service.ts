import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { WalletBalanceItem } from '../coingecko/coingecko.types.js';
import {
  COINGECKO_ATTRIBUTION,
  CoinGeckoAttribution,
} from '../markets/markets.service.js';
import { STOCK_CATALOG } from '../markets/stock-catalog.js';
import { SeekerSgtService } from './seeker-sgt.service.js';

// Fallback public Mainnet wallet if DEMO_WALLET_ADDRESS is not explicitly set
const FALLBACK_DEMO_WALLET = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';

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

@Injectable()
export class PortfolioService {
  private readonly logger = new Logger(PortfolioService.name);
  private readonly stockMints: Set<string>;
  private readonly stockSymbols: Set<string>;

  constructor(
    private readonly coingecko: CoingeckoService,
    private readonly seekerSgt: SeekerSgtService,
    private readonly configService: ConfigService,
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
    const configuredDemo = (this.configService.get<string>('DEMO_WALLET_ADDRESS') ?? '').trim();
    const targetAddress = isDemoPreview ? configuredDemo || FALLBACK_DEMO_WALLET : address;

    const [balancesResult, pnlResult, isSeekerVerified] = await Promise.all([
      this.safeGetBalances(targetAddress),
      this.safeGetPnl(targetAddress),
      this.seekerSgt.isSeekerHolder(address),
    ]);

    const tokenizedStocks: WalletBalanceItem[] = [];
    const crypto: WalletBalanceItem[] = [];

    for (const item of balancesResult.items) {
      if (this.stockMints.has(item.mint) || this.stockSymbols.has(item.symbol.toUpperCase())) {
        tokenizedStocks.push(item);
      } else {
        crypto.push(item);
      }
    }

    const computedTotal = balancesResult.items.reduce((sum, item) => sum + item.valueUsd, 0);

    return {
      address: targetAddress,
      isDemoPreview,
      isSeekerVerified,
      tokenizedStocks,
      crypto,
      totalUsd: pnlResult.totalValueUsd > 0 ? pnlResult.totalValueUsd : computedTotal,
      realizedPnlUsd: pnlResult.realizedPnlUsd,
      unrealizedPnlUsd: pnlResult.unrealizedPnlUsd,
      totalPnlUsd: pnlResult.totalPnlUsd,
      totalPnlPct: pnlResult.totalPnlPct,
      stale: balancesResult.stale || pnlResult.stale,
      attribution: COINGECKO_ATTRIBUTION,
    };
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
