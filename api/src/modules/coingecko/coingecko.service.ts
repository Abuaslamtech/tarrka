import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CachedResult,
  OhlcvPoint,
  RwaMarketItem,
  SolanaPoolItem,
  WalletBalanceItem,
  WalletPnlSummary,
} from './coingecko.types.js';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
  cachedAt: string;
}

const MARKETS_TTL_MS = 45_000;
const PORTFOLIO_TTL_MS = 120_000;
const DEFAULT_BASE_URL = 'https://pro-api.coingecko.com/api/v3';

@Injectable()
export class CoingeckoService {
  private readonly logger = new Logger(CoingeckoService.name);
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly mockMode: boolean;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = (this.configService.get<string>('COINGECKO_API_KEY') ?? '').trim();
    this.baseUrl = (
      this.configService.get<string>('COINGECKO_BASE_URL') ?? DEFAULT_BASE_URL
    ).replace(/\/+$/, '');
    this.mockMode =
      !this.apiKey && this.configService.get<string>('COINGECKO_MOCK_MODE') === 'true';
  }

  async getRwaMarkets(): Promise<CachedResult<RwaMarketItem[]>> {
    if (this.mockMode) {
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: [
          { id: 'nvidia-xstock', symbol: 'NVDAX', name: 'NVIDIA xStock', currentPriceUsd: 142.5, referencePriceUsd: 145.0, marketCapUsd: 52_000_000, volume24hUsd: 4_100_000, priceChange24hPct: 1.8 },
          { id: 'tesla-xstock', symbol: 'TSLAX', name: 'Tesla xStock', currentPriceUsd: 388.4, referencePriceUsd: 382.0, marketCapUsd: 44_000_000, volume24hUsd: 3_600_000, priceChange24hPct: 2.1 },
          { id: 'apple-xstock', symbol: 'AAPLX', name: 'Apple xStock', currentPriceUsd: 238.1, referencePriceUsd: 241.0, marketCapUsd: 38_000_000, volume24hUsd: 2_900_000, priceChange24hPct: -0.6 },
          { id: 'spy-xstock', symbol: 'SPYX', name: 'SPDR S&P 500 xStock', currentPriceUsd: 599.2, referencePriceUsd: 601.5, marketCapUsd: 61_000_000, volume24hUsd: 5_400_000, priceChange24hPct: 0.4 },
          { id: 'qqq-xstock', symbol: 'QQQX', name: 'Invesco QQQ xStock', currentPriceUsd: 516.8, referencePriceUsd: 515.0, marketCapUsd: 29_000_000, volume24hUsd: 2_200_000, priceChange24hPct: 0.9 },
          { id: 'amazon-xstock', symbol: 'AMZNX', name: 'Amazon xStock', currentPriceUsd: 218.5, referencePriceUsd: 221.0, marketCapUsd: 24_000_000, volume24hUsd: 1_800_000, priceChange24hPct: -0.9 },
          { id: 'coca-cola-xstock', symbol: 'KOX', name: 'Coca-Cola xStock', currentPriceUsd: 62.1, referencePriceUsd: 63.0, marketCapUsd: 8_000_000, volume24hUsd: 620_000, priceChange24hPct: 0.2 },
        ],
      };
    }
    return this.fetchWithCache('rwa:markets', MARKETS_TTL_MS, async () => {
      const payload = await this.requestJson<unknown[]>('/rwas/markets?vs_currency=usd&per_page=100');
      const items = Array.isArray(payload) ? payload : [];
      return items.map((raw) => this.mapRwaItem(raw as Record<string, unknown>));
    });
  }

  async getSolanaTokenPools(mint: string): Promise<CachedResult<SolanaPoolItem[]>> {
    if (this.mockMode) {
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: [
          {
            poolAddress: `mock-pool-${mint.slice(0, 8)}`,
            name: 'Tokenized Stock / USDC',
            dex: 'raydium',
            baseTokenAddress: mint,
            quoteTokenAddress: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
            priceUsd: 142.5,
            liquidityUsd: 840_000,
            volume24hUsd: 1_250_000,
            priceChange24hPct: 1.4,
          },
        ],
      };
    }
    const safeMint = encodeURIComponent(mint);
    return this.fetchWithCache(`solana:pools:${safeMint}`, MARKETS_TTL_MS, async () => {
      const payload = await this.requestJson<{ data?: Array<Record<string, unknown>> }>(
        `/onchain/networks/solana/tokens/${safeMint}/pools?page=1`,
      );
      const pools = Array.isArray(payload?.data) ? payload.data : [];
      return pools.map((pool) => this.mapSolanaPool(pool));
    });
  }

  async getSolanaTokenOhlcv(
    poolAddress: string,
    timeframe: 'hour' | 'day',
  ): Promise<CachedResult<OhlcvPoint[]>> {
    if (this.mockMode) {
      const nowSec = Math.floor(Date.now() / 1000);
      const step = timeframe === 'hour' ? 3600 : 86400;
      const count = timeframe === 'hour' ? 24 : 7;
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: Array.from({ length: count }, (_, idx) => {
          const base = 140 + Math.sin(idx * 0.6) * 2.5 + idx * 0.15;
          return {
            timestamp: nowSec - (count - idx) * step,
            open: Number(base.toFixed(2)),
            high: Number((base + 0.8).toFixed(2)),
            low: Number((base - 0.7).toFixed(2)),
            close: Number((base + 0.3).toFixed(2)),
            volume: 120_000 + idx * 5_000,
          };
        }),
      };
    }
    const safePool = encodeURIComponent(poolAddress);
    const limit = timeframe === 'hour' ? 24 : 7;
    return this.fetchWithCache(`solana:ohlcv:${safePool}:${timeframe}`, MARKETS_TTL_MS, async () => {
      const payload = await this.requestJson<{
        data?: { attributes?: { ohlcv_list?: number[][] } };
      }>(`/onchain/networks/solana/pools/${safePool}/ohlcv/${timeframe}?limit=${limit}`);
      const rows = payload?.data?.attributes?.ohlcv_list ?? [];
      return rows.map(([timestamp, open, high, low, close, volume]) => ({
        timestamp: Number(timestamp ?? 0),
        open: Number(open ?? 0),
        high: Number(high ?? 0),
        low: Number(low ?? 0),
        close: Number(close ?? 0),
        volume: Number(volume ?? 0),
      }));
    });
  }

  async getWalletBalances(address: string): Promise<CachedResult<WalletBalanceItem[]>> {
    if (this.mockMode) {
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: [
          {
            mint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
            symbol: 'NVDAX',
            name: 'NVIDIA xStock',
            amount: 4.5,
            priceUsd: 142.5,
            valueUsd: 641.25,
            priceChange24hPct: 1.8,
          },
          {
            mint: 'So11111111111111111111111111111111111111112',
            symbol: 'SOL',
            name: 'Solana',
            amount: 2.1,
            priceUsd: 180.0,
            valueUsd: 378.0,
            priceChange24hPct: 2.4,
          },
        ],
      };
    }
    const safeAddress = encodeURIComponent(address);
    return this.fetchWithCache(`wallet:balances:${safeAddress}`, PORTFOLIO_TTL_MS, async () => {
      const payload = await this.requestJson<{ data?: Array<Record<string, unknown>> }>(
        `/onchain/networks/solana/addresses/${safeAddress}/tokens`,
      );
      const tokens = Array.isArray(payload?.data) ? payload.data : [];
      return tokens.map((token) => this.mapWalletBalance(token));
    });
  }

  async getWalletPnl(address: string): Promise<CachedResult<WalletPnlSummary>> {
    if (this.mockMode) {
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: {
          totalValueUsd: 1019.25,
          realizedPnlUsd: 64.5,
          unrealizedPnlUsd: 38.75,
          totalPnlUsd: 103.25,
          totalPnlPct: 11.2,
        },
      };
    }
    const safeAddress = encodeURIComponent(address);
    return this.fetchWithCache(`wallet:pnl:${safeAddress}`, PORTFOLIO_TTL_MS, async () => {
      const payload = await this.requestJson<Record<string, unknown>>(
        `/onchain/networks/solana/addresses/${safeAddress}/pnl`,
      );
      const data = (payload?.data as Record<string, unknown> | undefined) ?? payload ?? {};
      const realizedPnlUsd = this.toNumber(data.realized_pnl_usd ?? data.realizedPnlUsd) ?? 0;
      const unrealizedPnlUsd = this.toNumber(data.unrealized_pnl_usd ?? data.unrealizedPnlUsd) ?? 0;
      const totalValueUsd = this.toNumber(data.total_value_usd ?? data.totalValueUsd) ?? 0;
      const totalPnlUsd =
        this.toNumber(data.total_pnl_usd ?? data.totalPnlUsd) ?? realizedPnlUsd + unrealizedPnlUsd;
      const totalPnlPct = this.toNumber(data.total_pnl_percentage ?? data.totalPnlPct);

      return {
        totalValueUsd,
        realizedPnlUsd,
        unrealizedPnlUsd,
        totalPnlUsd,
        totalPnlPct,
      };
    });
  }

  private async fetchWithCache<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>,
  ): Promise<CachedResult<T>> {
    const now = Date.now();
    const existing = this.cache.get(key) as CacheEntry<T> | undefined;

    if (existing && existing.expiresAt > now) {
      return {
        data: existing.data,
        stale: false,
        cachedAt: existing.cachedAt,
      };
    }

    try {
      const data = await fetcher();
      const cachedAt = new Date(now).toISOString();
      this.cache.set(key, {
        data,
        expiresAt: now + ttlMs,
        cachedAt,
      });
      return { data, stale: false, cachedAt };
    } catch (error) {
      if (existing) {
        this.logger.warn(
          `Serving stale cache for "${key}" after upstream error: ${this.sanitizeErrorMessage(error)}`,
        );
        return {
          data: existing.data,
          stale: true,
          cachedAt: existing.cachedAt,
        };
      }
      throw new Error(this.sanitizeErrorMessage(error));
    }
  }

  private async requestJson<T>(path: string): Promise<T> {
    if (!this.apiKey) {
      throw new Error('COINGECKO_API_KEY is not configured');
    }

    const url = `${this.baseUrl}${path}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        'x-cg-pro-api-key': this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`CoinGecko API request failed with status ${response.status}`);
    }

    return (await response.json()) as T;
  }

  private sanitizeErrorMessage(error: unknown): string {
    const raw = error instanceof Error ? error.message : String(error);
    if (!this.apiKey) {
      return raw;
    }
    return raw.split(this.apiKey).join('[REDACTED]');
  }

  private mapRwaItem(raw: Record<string, unknown>): RwaMarketItem {
    const symbolRaw = typeof raw.symbol === 'string' ? raw.symbol : '';
    return {
      id: String(raw.id ?? ''),
      symbol: symbolRaw.toUpperCase(),
      name: String(raw.name ?? ''),
      currentPriceUsd: this.toNumber(raw.current_price ?? raw.price_usd),
      referencePriceUsd: this.toNumber(
        raw.underlying_price ?? raw.reference_price ?? raw.nav_price ?? raw.peg_price,
      ),
      marketCapUsd: this.toNumber(raw.market_cap),
      volume24hUsd: this.toNumber(raw.total_volume ?? raw.volume_24h),
      priceChange24hPct: this.toNumber(raw.price_change_percentage_24h),
      raw,
    };
  }

  private mapSolanaPool(pool: Record<string, unknown>): SolanaPoolItem {
    const attrs = (pool.attributes as Record<string, unknown> | undefined) ?? pool;
    const relationships = (pool.relationships as Record<string, unknown> | undefined) ?? {};
    const baseToken =
      ((relationships.base_token as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const quoteToken =
      ((relationships.quote_token as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const dex =
      ((relationships.dex as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const volumeUsd = (attrs.volume_usd as Record<string, unknown> | undefined) ?? {};
    const priceChange = (attrs.price_change_percentage as Record<string, unknown> | undefined) ?? {};

    return {
      poolAddress: String(attrs.address ?? pool.id ?? '').replace(/^solana_/, ''),
      name: String(attrs.name ?? ''),
      dex: String(dex.id ?? 'unknown'),
      baseTokenAddress: String(baseToken.id ?? '').replace(/^solana_/, ''),
      quoteTokenAddress: String(quoteToken.id ?? '').replace(/^solana_/, ''),
      priceUsd: this.toNumber(attrs.base_token_price_usd) ?? 0,
      liquidityUsd: this.toNumber(attrs.reserve_in_usd) ?? 0,
      volume24hUsd: this.toNumber(volumeUsd.h24) ?? 0,
      priceChange24hPct: this.toNumber(priceChange.h24),
    };
  }

  private mapWalletBalance(token: Record<string, unknown>): WalletBalanceItem {
    const attrs = (token.attributes as Record<string, unknown> | undefined) ?? token;
    return {
      mint: String(attrs.address ?? token.id ?? '').replace(/^solana_/, ''),
      symbol: String(attrs.symbol ?? '').toUpperCase(),
      name: String(attrs.name ?? ''),
      amount: this.toNumber(attrs.amount ?? attrs.balance) ?? 0,
      priceUsd: this.toNumber(attrs.price_usd) ?? 0,
      valueUsd: this.toNumber(attrs.value_usd) ?? 0,
      priceChange24hPct: this.toNumber(attrs.price_change_percentage_24h),
      logoUrl: typeof attrs.image_url === 'string' ? attrs.image_url : undefined,
    };
  }

  private toNumber(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
}
