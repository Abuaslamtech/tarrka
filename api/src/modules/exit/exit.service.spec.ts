import { BadRequestException } from '@nestjs/common';
import { vi } from 'vitest';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { JupiterService } from '../trade/jupiter.service.js';
import { ExitService } from './exit.service.js';

describe('ExitService', () => {
  const mockCoingecko = {
    mockMode: true,
    getPool: vi.fn(),
    getTokenInfo: vi.fn(),
    getTokensMulti: vi.fn(),
  };
  const mockJupiter = {
    getTokenAmountForUsdc: vi.fn(),
    getUsdcValueOfToken: vi.fn(),
  };

  let service: ExitService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ExitService(
      mockCoingecko as unknown as CoingeckoService,
      mockJupiter as unknown as JupiterService,
    );
  });

  it('resolves a dexscreener pool link to its base mint and generates plain-English warnings', async () => {
    const poolAddr = 'ASrKL2w883y9oB4XWvhmFcEnQGXwV5WPjEvRe3D7SVBR';
    const tokenMint = 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn';

    mockCoingecko.getPool.mockResolvedValue({
      data: {
        address: poolAddr,
        baseTokenMint: tokenMint,
        quoteTokenMint: 'So11111111111111111111111111111111111111112',
        dex: 'pumpswap',
        liquidityUsd: 11_664,
        volume24hUsd: 8_400,
        createdAt: new Date(Date.now() - 4 * 3_600_000).toISOString(),
        buys1h: 10,
        sells1h: 30,
        buys24h: 100,
        sells24h: 180,
        lockedLiquidityPct: 0,
      },
    });
    mockCoingecko.getTokenInfo.mockResolvedValue({
      data: {
        mint: tokenMint,
        symbol: 'NIKU',
        name: 'Nikumaru',
        decimals: 6,
        mintAuthority: 'yes',
        freezeAuthority: 'yes',
        top10HolderPct: 78.2,
        holderCount: 410,
        gtScore: 28,
      },
    });
    mockCoingecko.getTokensMulti.mockResolvedValue({
      data: [
        {
          mint: tokenMint,
          symbol: 'NIKU',
          name: 'Nikumaru',
          decimals: 6,
          priceUsd: 0.000038,
          totalLiquidityUsd: 11_664,
          topPool: {
            address: poolAddr,
            dex: 'pumpswap',
            liquidityUsd: 11_664,
            volume24hUsd: 8_400,
            createdAt: new Date(Date.now() - 4 * 3_600_000).toISOString(),
            buys24h: 100,
            sells24h: 180,
          },
        },
      ],
    });
    mockJupiter.getTokenAmountForUsdc.mockRejectedValue(new Error('No route'));

    const res = await service.checkReality(`https://dexscreener.com/solana/${poolAddr}`, 100);

    expect(mockCoingecko.getPool).toHaveBeenCalledWith(poolAddr);
    expect(res.mint).toBe(tokenMint);
    expect(res.headline.source).toBe('estimate');
    expect(res.warnings).toContain('Creator can still mint new tokens');
    expect(res.warnings).toContain('Creator can freeze your tokens');
    expect(res.warnings.some((w) => w.includes('78.2%'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('$11,664'))).toBe(true);
    expect(res.warnings).toContain('More sellers than buyers in the last hour');
  });

  it('labels deep assets as estimates and uses the same model as the ladder', async () => {
    const mint = 'So11111111111111111111111111111111111111112';
    mockCoingecko.getTokensMulti.mockResolvedValue({ data: [
      { mint, symbol: 'SOL', decimals: 9, priceUsd: 57, totalLiquidityUsd: 687000000 },
    ] });
    mockCoingecko.getTokenInfo.mockResolvedValue({ data: null });
    const result = await service.checkReality(mint, 100);
    expect(result.sampleData).toBe(true);
    expect(result.headline.source).toBe('estimate');
    expect(result.headline.getBackUsd).toBe(99.75);
    expect(result.headline.getBackUsd).toBe(result.ladder[0].exitUsd);
    expect((await service.getPositionExit(mint, 1)).source).toBe('estimate');
    expect(mockJupiter.getTokenAmountForUsdc).not.toHaveBeenCalled();
  });

  it('rejects unparseable input with a friendly BadRequestException', async () => {
    await expect(service.checkReality('hello world')).rejects.toThrow(BadRequestException);
  });

  it('returns Jupiter quote for getPositionExit and falls back gracefully on no route', async () => {
    const tokenMint = 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn';
    mockCoingecko.getTokensMulti.mockResolvedValue({
      data: [
        {
          mint: tokenMint,
          symbol: 'NIKU',
          name: 'Nikumaru',
          decimals: 6,
          priceUsd: 0.00004,
          totalLiquidityUsd: 12_000,
          topPool: {
            address: 'pool1',
            dex: 'pumpswap',
            liquidityUsd: 12_000,
            volume24hUsd: 5000,
            createdAt: null,
            buys24h: 10,
            sells24h: 10,
          },
        },
      ],
    });

    mockJupiter.getUsdcValueOfToken.mockResolvedValueOnce({
      outUsdc: 1412.5,
      priceImpactPct: 29.4,
      raw: { inAmount: '50000000000000', outAmount: '1412500000', otherAmountThreshold: '1400000000', priceImpactPct: '0.294' },
    });

    const jupRes = await service.getPositionExit(tokenMint, 50_000_000);
    expect(jupRes.source).toBe('jupiter');
    expect(jupRes.trueExitUsd).toBe(1412.5);
    expect(jupRes.paperValueUsd).toBe(2000);
    expect(jupRes.grade).toBe('TRAPPED');

    mockJupiter.getUsdcValueOfToken.mockRejectedValueOnce(new Error('No route'));
    const estRes = await service.getPositionExit(tokenMint, 50_000_000);
    expect(estRes.source).toBe('estimate');
    expect(estRes.trueExitUsd).toBeGreaterThan(0);
    expect(estRes.grade).toBe('TRAPPED');
  });
});
