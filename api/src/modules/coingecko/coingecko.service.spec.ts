import { ConfigService } from '@nestjs/config';
import { vi } from 'vitest';
import { CoingeckoService } from './coingecko.service.js';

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
});
