import { vi } from 'vitest';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { DEMO_HOLDINGS } from './demo-holdings.js';
import { PortfolioService } from './portfolio.service.js';
import { SeekerSgtService } from './seeker-sgt.service.js';

describe('PortfolioService', () => {
  const mockCoingecko = {
    getWalletBalances: vi.fn(),
    getWalletPnl: vi.fn(),
    getTokensMulti: vi.fn(),
  };
  const mockSeeker = {
    isSeekerHolder: vi.fn(),
  };

  let service: PortfolioService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PortfolioService(
      mockCoingecko as unknown as CoingeckoService,
      mockSeeker as unknown as SeekerSgtService,
    );
  });

  it('prices curated demo holdings via getTokensMulti with illusionGapUsd > 0 and a TRAPPED token', async () => {
    mockSeeker.isSeekerHolder.mockResolvedValue(true);
    mockCoingecko.getTokensMulti.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-11T10:00:00.000Z',
      data: DEMO_HOLDINGS.map((h) => ({
        mint: h.mint,
        symbol: h.symbol,
        name: h.name,
        decimals: h.decimals,
        priceUsd: h.fallbackPriceUsd,
        totalLiquidityUsd: h.fallbackLiquidityUsd,
        topPool: {
          address: `pool-${h.symbol}`,
          dex: 'pumpswap',
          liquidityUsd: h.fallbackLiquidityUsd,
          volume24hUsd: 10_000,
          createdAt: '2026-11-19T00:00:00Z',
          buys24h: 100,
          sells24h: 100,
        },
      })),
    });

    const result = await service.getPortfolio('AnyUserWallet111111111111111111111111111', 'demo');

    expect(mockCoingecko.getTokensMulti).toHaveBeenCalledTimes(1);
    expect(mockCoingecko.getWalletBalances).not.toHaveBeenCalled();
    expect(result.isDemoPreview).toBe(true);
    expect(result.isSeekerVerified).toBe(true);
    expect(result.paperTotalUsd).toBeGreaterThan(result.trueExitTotalUsd);
    expect(result.illusionGapUsd).toBeGreaterThan(0);
    expect(result.crypto.some((h) => h.exitGrade === 'TRAPPED')).toBe(true);
    expect(result.attribution.text).toBe('Powered by CoinGecko');
  });

  it('enriches connected wallet holdings with trueExitUsd and sorts by illusion gap', async () => {
    mockSeeker.isSeekerHolder.mockResolvedValue(false);
    mockCoingecko.getWalletBalances.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-11T10:00:00.000Z',
      data: [
        {
          mint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
          symbol: 'NVDAX',
          name: 'NVIDIA xStock',
          amount: 2.5,
          priceUsd: 142.5,
          valueUsd: 356.25,
          priceChange24hPct: 1.4,
        },
        {
          mint: 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn',
          symbol: 'NIKU',
          name: 'Nikumaru',
          amount: 50_000_000,
          priceUsd: 0.00004,
          valueUsd: 2000,
          priceChange24hPct: -12,
        },
        {
          mint: 'So11111111111111111111111111111111111111112',
          symbol: 'SOL',
          name: 'Solana',
          amount: 1.2,
          priceUsd: 60,
          valueUsd: 72,
          priceChange24hPct: 2.0,
        },
      ],
    });
    mockCoingecko.getWalletPnl.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-11T10:00:00.000Z',
      data: {
        totalValueUsd: 2428.25,
        realizedPnlUsd: 42.5,
        unrealizedPnlUsd: 18.75,
        totalPnlUsd: 61.25,
        totalPnlPct: 12.0,
      },
    });
    mockCoingecko.getTokensMulti.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-11T10:00:00.000Z',
      data: [
        {
          mint: 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn',
          symbol: 'NIKU',
          name: 'Nikumaru',
          decimals: 6,
          priceUsd: 0.00004,
          totalLiquidityUsd: 12_000,
          topPool: {
            address: 'pool1',
            dex: 'pumpswap',
            liquidityUsd: 12_000,
            volume24hUsd: 8000,
            createdAt: null,
            buys24h: 10,
            sells24h: 20,
          },
        },
      ],
    });

    const result = await service.getPortfolio('Wallet11111111111111111111111111111111111', 'connected');

    expect(result.tokenizedStocks).toHaveLength(1);
    expect(result.crypto).toHaveLength(2);
    expect(result.crypto[0].symbol).toBe('NIKU');
    expect(result.crypto[0].exitGrade).toBe('TRAPPED');
    expect(result.illusionGapUsd).toBeGreaterThan(400);
  });
});
