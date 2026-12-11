import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CachedResult,
  OhlcvPoint,
  PoolDetailItem,
  RwaMarketItem,
  SolanaPoolItem,
  TokenInfoItem,
  TokenMarketItem,
  TokenTopPool,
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

const MOCK_TOKENS: Record<string, TokenMarketItem> = {
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: {
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
    name: 'Bonk',
    decimals: 5,
    priceUsd: 0.000001844,
    totalLiquidityUsd: 1_302_393,
    imageUrl: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587',
    topPool: {
      address: '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9',
      dex: 'orca',
      liquidityUsd: 1_302_393,
      volume24hUsd: 414_028,
      createdAt: '2026-05-01T00:00:04Z',
      buys24h: 3791,
      sells24h: 4191,
    },
  },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: {
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
    name: 'Jupiter',
    decimals: 6,
    priceUsd: 0.1906,
    totalLiquidityUsd: 3_099_089,
    imageUrl: 'https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489',
    topPool: {
      address: 'C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg',
      dex: 'orca',
      liquidityUsd: 3_099_089,
      volume24hUsd: 2_589_635,
      createdAt: '2024-01-31T00:00:00Z',
      buys24h: 4200,
      sells24h: 3900,
    },
  },
  DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn: {
    mint: 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn',
    symbol: 'NIKU',
    name: 'Nikumaru',
    decimals: 6,
    priceUsd: 0.000038,
    totalLiquidityUsd: 11_664,
    topPool: {
      address: 'ASrKL2w883y9oB4XWvhmFcEnQGXwV5WPjEvRe3D7SVBR',
      dex: 'pumpswap',
      liquidityUsd: 11_664,
      volume24hUsd: 8_400,
      createdAt: '2026-11-19T06:34:17Z',
      buys24h: 110,
      sells24h: 185,
    },
  },
  '63SErNtBMa4oM2P2QFFu62YTzuNQCtxwBufH5rLHpump': {
    mint: '63SErNtBMa4oM2P2QFFu62YTzuNQCtxwBufH5rLHpump',
    symbol: 'LDR',
    name: 'Lean Directory',
    decimals: 6,
    priceUsd: 0.0001426,
    totalLiquidityUsd: 25_977,
    topPool: {
      address: 'BwmG7qfCbcLVMnJ2b2uNeUbYKkmbY4gXazSN4qRwL7LJ',
      dex: 'pumpswap',
      liquidityUsd: 25_977,
      volume24hUsd: 14_200,
      createdAt: '2026-12-09T05:45:26Z',
      buys24h: 92,
      sells24h: 105,
    },
  },
  GVzhPxhxLNBvV7jQJBBa5RvzGexxm6PxcE2NGohLpump: {
    mint: 'GVzhPxhxLNBvV7jQJBBa5RvzGexxm6PxcE2NGohLpump',
    symbol: 'FUNNY',
    name: 'Funny Money',
    decimals: 6,
    priceUsd: 0.0004331,
    totalLiquidityUsd: 41_959,
    topPool: {
      address: 'DNbigxWkHfPoV3e2VXgdAFD1vNHu1tkhNB7qBxYAUFgc',
      dex: 'pumpswap',
      liquidityUsd: 41_959,
      volume24hUsd: 29_500,
      createdAt: '2026-12-01T14:40:19Z',
      buys24h: 240,
      sells24h: 215,
    },
  },
  So11111111111111111111111111111111111111112: {
    mint: 'So11111111111111111111111111111111111111112',
    symbol: 'SOL',
    name: 'Wrapped SOL',
    decimals: 9,
    priceUsd: 57.24,
    totalLiquidityUsd: 687_000_000,
    topPool: null,
  },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: {
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
    priceUsd: 1.0,
    totalLiquidityUsd: 500_000_000,
    topPool: null,
  },
};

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

  async getTokensMulti(mints: string[]): Promise<CachedResult<TokenMarketItem[]>> {
    const cleanMints = [...new Set(mints.map((m) => m.trim()).filter(Boolean))];
    if (cleanMints.length === 0) {
      return { data: [], stale: false, cachedAt: new Date().toISOString() };
    }

    if (this.mockMode) {
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: cleanMints.map(
          (mint) =>
            MOCK_TOKENS[mint] ?? {
              mint,
              symbol: mint.slice(0, 4).toUpperCase(),
              name: `Token ${mint.slice(0, 6)}`,
              decimals: 6,
              priceUsd: 0.0005,
              totalLiquidityUsd: 14_000,
              topPool: {
                address: `mock-pool-${mint.slice(0, 8)}`,
                dex: 'pumpswap',
                liquidityUsd: 14_000,
                volume24hUsd: 6_200,
                createdAt: new Date(Date.now() - 8 * 3_600_000).toISOString(),
                buys24h: 64,
                sells24h: 112,
              },
            },
        ),
      };
    }

    const chunks: string[][] = [];
    for (let i = 0; i < cleanMints.length; i += 30) {
      chunks.push(cleanMints.slice(i, i + 30));
    }

    const results: TokenMarketItem[] = [];
    let anyStale = false;
    let latestCachedAt = new Date().toISOString();

    for (const chunk of chunks) {
      const joined = chunk.map((m) => encodeURIComponent(m)).join(',');
      const res = await this.fetchWithCache(
        `solana:tokens:multi:${chunk.join(',')}`,
        MARKETS_TTL_MS,
        async () => {
          const payload = await this.requestJson<{
            data?: Array<Record<string, unknown>>;
            included?: Array<Record<string, unknown>>;
          }>(`/onchain/networks/solana/tokens/multi/${joined}?include=top_pools`);
          return this.mapTokensMultiResponse(payload);
        },
      );
      results.push(...res.data);
      anyStale = anyStale || res.stale;
      latestCachedAt = res.cachedAt;
    }

    return { data: results, stale: anyStale, cachedAt: latestCachedAt };
  }

  async getTokenInfo(mint: string): Promise<CachedResult<TokenInfoItem>> {
    const cleanMint = mint.trim();
    if (this.mockMode) {
      const known = MOCK_TOKENS[cleanMint];
      const isDeep =
        cleanMint === 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' ||
        cleanMint === 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: {
          mint: cleanMint,
          symbol: known?.symbol ?? cleanMint.slice(0, 4).toUpperCase(),
          name: known?.name ?? `Token ${cleanMint.slice(0, 6)}`,
          decimals: known?.decimals ?? 6,
          imageUrl: known?.imageUrl,
          mintAuthority: isDeep ? null : 'yes',
          freezeAuthority: null,
          top10HolderPct: isDeep ? 38.4 : 64.2,
          holderCount: isDeep ? 1_015_527 : 640,
          gtScore: isDeep ? 68.5 : 34.0,
        },
      };
    }

    const safeMint = encodeURIComponent(cleanMint);
    return this.fetchWithCache(`solana:token:info:${safeMint}`, MARKETS_TTL_MS, async () => {
      const payload = await this.requestJson<{ data?: Record<string, unknown> }>(
        `/onchain/networks/solana/tokens/${safeMint}/info`,
      );
      return this.mapTokenInfo(cleanMint, payload?.data ?? {});
    });
  }

  async getPool(address: string): Promise<CachedResult<PoolDetailItem>> {
    const cleanAddress = address.trim();
    if (this.mockMode) {
      const match = Object.values(MOCK_TOKENS).find(
        (t) => t.topPool?.address === cleanAddress,
      );
      const isThin =
        !match ||
        (match.topPool?.liquidityUsd ?? 0) < 50_000;
      return {
        stale: false,
        cachedAt: new Date().toISOString(),
        data: {
          address: cleanAddress,
          baseTokenMint: match?.mint ?? 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn',
          quoteTokenMint: 'So11111111111111111111111111111111111111112',
          dex: match?.topPool?.dex ?? 'pumpswap',
          liquidityUsd: match?.topPool?.liquidityUsd ?? 11_664,
          volume24hUsd: match?.topPool?.volume24hUsd ?? 8_400,
          createdAt: match?.topPool?.createdAt ?? new Date(Date.now() - 8 * 3_600_000).toISOString(),
          buys1h: isThin ? 12 : 106,
          sells1h: isThin ? 29 : 81,
          buys24h: match?.topPool?.buys24h ?? 110,
          sells24h: match?.topPool?.sells24h ?? 185,
          lockedLiquidityPct: isThin ? 0 : 95,
        },
      };
    }

    const safeAddr = encodeURIComponent(cleanAddress);
    return this.fetchWithCache(`solana:pool:${safeAddr}`, MARKETS_TTL_MS, async () => {
      const payload = await this.requestJson<{ data?: Record<string, unknown> }>(
        `/onchain/networks/solana/pools/${safeAddr}`,
      );
      return this.mapPoolDetail(cleanAddress, payload?.data ?? {});
    });
  }

  mapTokensMultiResponse(payload: {
    data?: Array<Record<string, unknown>>;
    included?: Array<Record<string, unknown>>;
  }): TokenMarketItem[] {
    const includedPools = new Map<string, TokenTopPool>();
    for (const rawPool of payload?.included ?? []) {
      const mapped = this.mapIncludedTopPool(rawPool);
      const id = String(rawPool.id ?? '');
      if (id) {
        includedPools.set(id, mapped);
      }
      if (mapped.address) {
        includedPools.set(mapped.address, mapped);
      }
    }

    return (payload?.data ?? []).map((rawToken) => {
      const attrs = (rawToken.attributes as Record<string, unknown> | undefined) ?? rawToken;
      const rels = (rawToken.relationships as Record<string, unknown> | undefined) ?? {};
      const topPoolRefs =
        ((rels.top_pools as Record<string, unknown> | undefined)?.data as
          | Array<Record<string, unknown>>
          | undefined) ?? [];

      let bestPool: TokenTopPool | null = null;
      for (const ref of topPoolRefs) {
        const refId = String(ref.id ?? '');
        const candidate =
          includedPools.get(refId) ?? includedPools.get(refId.replace(/^solana_/, ''));
        if (candidate && (!bestPool || candidate.liquidityUsd > bestPool.liquidityUsd)) {
          bestPool = candidate;
        }
      }

      const mint = String(attrs.address ?? rawToken.id ?? '').replace(/^solana_/, '');
      return {
        mint,
        symbol: String(attrs.symbol ?? '').toUpperCase(),
        name: String(attrs.name ?? ''),
        decimals: this.toNumber(attrs.decimals) ?? 6,
        priceUsd: this.toNumber(attrs.price_usd),
        totalLiquidityUsd:
          this.toNumber(attrs.total_reserve_in_usd) ?? bestPool?.liquidityUsd ?? 0,
        topPool: bestPool,
        imageUrl: typeof attrs.image_url === 'string' ? attrs.image_url : undefined,
      };
    });
  }

  mapTokenInfo(fallbackMint: string, rawData: Record<string, unknown>): TokenInfoItem {
    const attrs = (rawData.attributes as Record<string, unknown> | undefined) ?? rawData;
    const holders = (attrs.holders as Record<string, unknown> | undefined) ?? {};
    const dist =
      (holders.distribution_percentage as Record<string, unknown> | undefined) ?? {};

    return {
      mint: String(attrs.address ?? rawData.id ?? fallbackMint).replace(/^solana_/, ''),
      symbol: String(attrs.symbol ?? '').toUpperCase(),
      name: String(attrs.name ?? ''),
      decimals: this.toNumber(attrs.decimals) ?? 6,
      imageUrl: typeof attrs.image_url === 'string' ? attrs.image_url : undefined,
      mintAuthority: this.normalizeAuthority(attrs.mint_authority),
      freezeAuthority: this.normalizeAuthority(attrs.freeze_authority),
      top10HolderPct: this.toNumber(dist.top_10),
      holderCount: this.toNumber(holders.count),
      gtScore: this.toNumber(attrs.gt_score),
    };
  }

  mapPoolDetail(fallbackAddress: string, rawData: Record<string, unknown>): PoolDetailItem {
    const attrs = (rawData.attributes as Record<string, unknown> | undefined) ?? rawData;
    const rels = (rawData.relationships as Record<string, unknown> | undefined) ?? {};
    const baseData =
      ((rels.base_token as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const quoteData =
      ((rels.quote_token as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const dexData =
      ((rels.dex as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const volumeUsd = (attrs.volume_usd as Record<string, unknown> | undefined) ?? {};
    const txs = (attrs.transactions as Record<string, unknown> | undefined) ?? {};
    const h1 = (txs.h1 as Record<string, unknown> | undefined) ?? {};
    const h24 = (txs.h24 as Record<string, unknown> | undefined) ?? {};

    return {
      address: String(attrs.address ?? rawData.id ?? fallbackAddress).replace(/^solana_/, ''),
      baseTokenMint: String(baseData.id ?? '').replace(/^solana_/, ''),
      quoteTokenMint: String(quoteData.id ?? '').replace(/^solana_/, ''),
      dex: String(dexData.id ?? 'unknown'),
      liquidityUsd: this.toNumber(attrs.reserve_in_usd) ?? 0,
      volume24hUsd: this.toNumber(volumeUsd.h24) ?? 0,
      createdAt: typeof attrs.pool_created_at === 'string' ? attrs.pool_created_at : null,
      buys1h: this.toNumber(h1.buys) ?? 0,
      sells1h: this.toNumber(h1.sells) ?? 0,
      buys24h: this.toNumber(h24.buys) ?? 0,
      sells24h: this.toNumber(h24.sells) ?? 0,
      lockedLiquidityPct: this.toNumber(attrs.locked_liquidity_percentage),
    };
  }

  private mapIncludedTopPool(rawPool: Record<string, unknown>): TokenTopPool {
    const attrs = (rawPool.attributes as Record<string, unknown> | undefined) ?? rawPool;
    const rels = (rawPool.relationships as Record<string, unknown> | undefined) ?? {};
    const dexData =
      ((rels.dex as Record<string, unknown> | undefined)?.data as
        | Record<string, unknown>
        | undefined) ?? {};
    const volumeUsd = (attrs.volume_usd as Record<string, unknown> | undefined) ?? {};
    const txs = (attrs.transactions as Record<string, unknown> | undefined) ?? {};
    const h24 = (txs.h24 as Record<string, unknown> | undefined) ?? {};

    return {
      address: String(attrs.address ?? rawPool.id ?? '').replace(/^solana_/, ''),
      dex: String(dexData.id ?? 'unknown'),
      liquidityUsd: this.toNumber(attrs.reserve_in_usd) ?? 0,
      volume24hUsd: this.toNumber(volumeUsd.h24) ?? 0,
      createdAt: typeof attrs.pool_created_at === 'string' ? attrs.pool_created_at : null,
      buys24h: this.toNumber(h24.buys) ?? 0,
      sells24h: this.toNumber(h24.sells) ?? 0,
    };
  }

  private normalizeAuthority(value: unknown): string | null {
    if (value === null || value === undefined || value === false) {
      return null;
    }
    if (value === true) {
      return 'active';
    }
    const str = String(value).trim();
    if (!str || str.toLowerCase() === 'no' || str.toLowerCase() === 'false') {
      return null;
    }
    return str;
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
