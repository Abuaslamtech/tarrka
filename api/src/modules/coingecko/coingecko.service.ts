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

  constructor(private readonly configService: ConfigService) {
    this.apiKey = (this.configService.get<string>('COINGECKO_API_KEY') ?? '').trim();
    this.baseUrl = (
      this.configService.get<string>('COINGECKO_BASE_URL') ?? DEFAULT_BASE_URL
    ).replace(/\/+$/, '');
  }

  async getRwaMarkets(): Promise<CachedResult<RwaMarketItem[]>> {
    return this.fetchWithCache('rwa:markets', MARKETS_TTL_MS, async () => {
      const payload = await this.requestJson<unknown[]>('/rwas/markets?vs_currency=usd&per_page=100');
      const items = Array.isArray(payload) ? payload : [];
      return items.map((raw) => this.mapRwaItem(raw as Record<string, unknown>));
    });
  }

  async getSolanaTokenPools(mint: string): Promise<CachedResult<SolanaPoolItem[]>> {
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
