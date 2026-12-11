import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';
import { CoingeckoService } from './coingecko.service.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
function loadFixture<T>(name: string): T {
  return JSON.parse(readFileSync(join(__dirname, '__fixtures__', name), 'utf8')) as T;
}

describe('CoingeckoService', () => {
  const TEST_KEY = 'CG-super-secret-test-key-12345';
  const BASE_URL = 'https://pro-api.coingecko.com/api/v3';

  let service: CoingeckoService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T12:00:00.000Z'));

    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const configService = {
      get: (key: string, defaultValue?: string) => {
        if (key === 'COINGECKO_API_KEY') return TEST_KEY;
        if (key === 'COINGECKO_BASE_URL') return BASE_URL;
        return defaultValue;
      },
    } as unknown as ConfigService;

    service = new CoingeckoService(configService);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('caches successful RWA market responses within TTL and sends x-cg-pro-api-key header', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'nvidia-xstock',
          symbol: 'nvdax',
          name: 'NVIDIA xStock',
          current_price: 142.5,
          underlying_price: 145.0,
          market_cap: 50_000_000,
          total_volume: 4_200_000,
          price_change_percentage_24h: 1.8,
        },
      ],
    });

    const first = await service.getRwaMarkets();
    const second = await service.getRwaMarkets();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain(`${BASE_URL}/rwas/markets`);
    expect((init.headers as Record<string, string>)['x-cg-pro-api-key']).toBe(TEST_KEY);
    expect(first.stale).toBe(false);
    expect(first.data).toHaveLength(1);
    expect(first.data[0].symbol).toBe('NVDAX');
    expect(second.data).toEqual(first.data);
  });

  it('serves stale cached data with stale=true when CoinGecko returns 429', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'tesla-xstock',
          symbol: 'tslax',
          name: 'Tesla xStock',
          current_price: 380.2,
          underlying_price: 385.0,
        },
      ],
    });

    const seeded = await service.getRwaMarkets();
    expect(seeded.stale).toBe(false);

    // Advance past 45s TTL
    vi.advanceTimersByTime(60_000);

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests',
      text: async () => 'Rate limit exceeded',
    });

    const fallback = await service.getRwaMarkets();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fallback.stale).toBe(true);
    expect(fallback.data).toEqual(seeded.data);
  });

  it('never leaks COINGECKO_API_KEY in thrown error messages', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      text: async () => `Upstream error for key ${TEST_KEY} at ${BASE_URL}`,
    });

    let caughtError: Error | undefined;
    try {
      await service.getRwaMarkets();
    } catch (err) {
      caughtError = err as Error;
    }

    expect(caughtError).toBeDefined();
    expect(caughtError?.message).not.toContain(TEST_KEY);
  });

  it('maps real tokens-multi fixture with included top_pools', () => {
    const fixture = loadFixture<{
      data: Array<Record<string, unknown>>;
      included: Array<Record<string, unknown>>;
    }>('tokens-multi.json');

    const mapped = service.mapTokensMultiResponse(fixture);
    expect(mapped).toHaveLength(2);
    expect(mapped[0].mint).toBe('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
    expect(mapped[0].symbol).toBe('BONK');
    expect(mapped[0].decimals).toBe(5);
    expect(mapped[0].priceUsd).toBeGreaterThan(0);
    expect(mapped[0].topPool?.address).toBe('5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9');
    expect(mapped[0].topPool?.liquidityUsd).toBeGreaterThan(100_000);
  });

  it('maps real token-info fixture and normalizes "no" authorities to null', () => {
    const fixture = loadFixture<{ data: Record<string, unknown> }>('token-info.json');
    const mapped = service.mapTokenInfo('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', fixture.data);

    expect(mapped.symbol).toBe('BONK');
    expect(mapped.mintAuthority).toBeNull();
    expect(mapped.freezeAuthority).toBeNull();
    expect(mapped.top10HolderPct).toBeCloseTo(40.4103, 2);
    expect(mapped.holderCount).toBeGreaterThan(1_000_000);
    expect(mapped.gtScore).toBeGreaterThan(50);
  });

  it('maps real pool fixture with h1/h24 transactions and locked liquidity', () => {
    const fixture = loadFixture<{ data: Record<string, unknown> }>('pool.json');
    const mapped = service.mapPoolDetail('5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9', fixture.data);

    expect(mapped.dex).toBe('orca');
    expect(mapped.baseTokenMint).toBe('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263');
    expect(mapped.liquidityUsd).toBeGreaterThan(100_000);
    expect(mapped.buys1h).toBe(106);
    expect(mapped.sells1h).toBe(81);
    expect(mapped.lockedLiquidityPct).toBe(0);
  });
});
