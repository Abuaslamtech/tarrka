import { vi } from 'vitest';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { MarketsService } from './markets.service.js';

describe('MarketsService', () => {
  const mockCoingecko = {
    getRwaMarkets: vi.fn(),
    getSolanaTokenPools: vi.fn(),
    getSolanaTokenOhlcv: vi.fn(),
  };

  let service: MarketsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MarketsService(mockCoingecko as unknown as CoingeckoService);
  });

  it('auto-selects the issuer with lowest spread among DEEP/MODERATE pools and includes attribution', async () => {
    mockCoingecko.getRwaMarkets.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-07T15:00:00.000Z',
      data: [
        {
          id: 'apple-xstock',
          symbol: 'AAPLX',
          name: 'Apple xStock',
          currentPriceUsd: 245.0,
          referencePriceUsd: 240.0,
          marketCapUsd: 20_000_000,
          volume24hUsd: 2_000_000,
          priceChange24hPct: 1.2,
        },
        {
          id: 'apple-ondo',
          symbol: 'AAPLON',
          name: 'Apple Ondo',
          currentPriceUsd: 238.0,
          referencePriceUsd: 240.0,
          marketCapUsd: 15_000_000,
          volume24hUsd: 1_500_000,
          priceChange24hPct: 0.9,
        },
      ],
    });

    // AAPL has 2 issuers in catalog: xStocks and Ondo
    mockCoingecko.getSolanaTokenPools
      .mockResolvedValueOnce({
        stale: false,
        cachedAt: '2026-12-07T15:00:00.000Z',
        data: [
          {
            poolAddress: 'pool-xstocks-aapl',
            name: 'AAPLx / USDC',
            dex: 'raydium',
            baseTokenAddress: 'mint1',
            quoteTokenAddress: 'usdc',
            priceUsd: 245.0,
            liquidityUsd: 800_000,
            volume24hUsd: 500_000,
            priceChange24hPct: 1.2,
          },
        ],
      })
      .mockResolvedValueOnce({
        stale: false,
        cachedAt: '2026-12-07T15:00:00.000Z',
        data: [
          {
            poolAddress: 'pool-ondo-aapl',
            name: 'AAPLon / USDC',
            dex: 'orca',
            baseTokenAddress: 'mint2',
            quoteTokenAddress: 'usdc',
            priceUsd: 238.0,
            liquidityUsd: 600_000,
            volume24hUsd: 400_000,
            priceChange24hPct: 0.9,
          },
        ],
      });

    const detail = await service.getStockDetail('AAPL');

    expect(detail.attribution).toEqual({
      text: 'Powered by CoinGecko',
      url: 'https://www.coingecko.com',
    });
    expect(detail.issuers).toHaveLength(2);
    expect(detail.recommendedIssuer?.issuerId).toBe('ondo');
    expect(detail.buyStatus).toBe('ON_SALE');
    expect(detail.liquidityGrade).toBe('DEEP');
  });

  it('handles gracefully when one issuer pool lookup fails', async () => {
    mockCoingecko.getRwaMarkets.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-07T15:00:00.000Z',
      data: [
        {
          id: 'apple-xstock',
          symbol: 'AAPLX',
          name: 'Apple xStock',
          currentPriceUsd: 237.6,
          referencePriceUsd: 240.0,
          marketCapUsd: 20_000_000,
          volume24hUsd: 2_000_000,
          priceChange24hPct: -0.5,
        },
      ],
    });

    mockCoingecko.getSolanaTokenPools
      .mockResolvedValueOnce({
        stale: false,
        cachedAt: '2026-12-07T15:00:00.000Z',
        data: [
          {
            poolAddress: 'pool-xstocks-aapl',
            name: 'AAPLx / USDC',
            dex: 'raydium',
            baseTokenAddress: 'mint1',
            quoteTokenAddress: 'usdc',
            priceUsd: 237.6,
            liquidityUsd: 350_000,
            volume24hUsd: 250_000,
            priceChange24hPct: -0.5,
          },
        ],
      })
      .mockRejectedValueOnce(new Error('Upstream timeout'));

    const detail = await service.getStockDetail('AAPL');

    expect(detail.issuers.length).toBeGreaterThanOrEqual(1);
    expect(detail.recommendedIssuer?.issuerId).toBe('xstocks');
    expect(detail.liquidityGrade).toBe('MODERATE');
  });
});
