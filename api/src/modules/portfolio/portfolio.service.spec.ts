import { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { PortfolioService } from './portfolio.service.js';
import { SeekerSgtService } from './seeker-sgt.service.js';

describe('PortfolioService', () => {
  const DEMO_WALLET = 'DemoWalletPublicKey11111111111111111111111111';
  const mockCoingecko = {
    getWalletBalances: vi.fn(),
    getWalletPnl: vi.fn(),
  };
  const mockSeeker = {
    isSeekerHolder: vi.fn(),
  };

  let service: PortfolioService;

  beforeEach(() => {
    vi.clearAllMocks();
    const configService = {
      get: (key: string) => {
        if (key === 'DEMO_WALLET_ADDRESS') return DEMO_WALLET;
        return undefined;
      },
    } as unknown as ConfigService;

    service = new PortfolioService(
      mockCoingecko as unknown as CoingeckoService,
      mockSeeker as unknown as SeekerSgtService,
      configService,
    );
  });

  it('returns live CoinGecko Wallet PnL for allowlisted public demo wallet when mode=demo', async () => {
    mockSeeker.isSeekerHolder.mockResolvedValue(false);
    mockCoingecko.getWalletBalances.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-07T15:00:00.000Z',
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
          mint: 'So11111111111111111111111111111111111111112',
          symbol: 'SOL',
          name: 'Solana',
          amount: 1.2,
          priceUsd: 180,
          valueUsd: 216,
          priceChange24hPct: 3.2,
        },
      ],
    });
    mockCoingecko.getWalletPnl.mockResolvedValue({
      stale: false,
      cachedAt: '2026-12-07T15:00:00.000Z',
      data: {
        totalValueUsd: 572.25,
        realizedPnlUsd: 42.5,
        unrealizedPnlUsd: 18.75,
        totalPnlUsd: 61.25,
        totalPnlPct: 12.0,
      },
    });

    const result = await service.getPortfolio('AnyUserWallet111111111111111111111111111', 'demo');

    expect(mockCoingecko.getWalletBalances).toHaveBeenCalledWith(DEMO_WALLET);
    expect(mockCoingecko.getWalletPnl).toHaveBeenCalledWith(DEMO_WALLET);
    expect(result.isDemoPreview).toBe(true);
    expect(result.tokenizedStocks).toHaveLength(1);
    expect(result.crypto).toHaveLength(1);
    expect(result.realizedPnlUsd).toBe(42.5);
    expect(result.attribution.text).toBe('Powered by CoinGecko');
  });
});
