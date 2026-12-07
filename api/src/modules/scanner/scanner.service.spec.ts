import { vi } from 'vitest';
import { MarketsService } from '../markets/markets.service.js';
import { ScannerService } from './scanner.service.js';

describe('ScannerService', () => {
  const mockMarkets = {
    getStockDetail: vi.fn(),
  };

  let service: ScannerService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ScannerService(mockMarkets as unknown as MarketsService);
    mockMarkets.getStockDetail.mockImplementation(async (symbol: string) => ({
      symbol,
      name: `${symbol} Corp`,
      onchainPriceUsd: 150,
      referencePriceUsd: 152,
      spreadPct: -1.31,
      buyStatus: 'ON_SALE',
      sellStatus: 'DISCOUNT_WARNING',
      primaryTokenSymbol: `${symbol}x`,
    }));
  });

  it('resolves Nvidia / Apple to tier DIRECT with live StockDetailResponse', async () => {
    const res = await service.identify({ sampleBrand: 'Nvidia' });

    expect(res.tier).toBe('DIRECT');
    expect(res.matchedSymbol).toBe('NVDA');
    expect(res.stockDetail?.symbol).toBe('NVDA');
    expect(mockMarkets.getStockDetail).toHaveBeenCalledWith('NVDA');
  });

  it('resolves Nike / Starbucks to tier ETF_PROXY with SPYx', async () => {
    const res = await service.identify({ sampleBrand: 'Nike' });

    expect(res.tier).toBe('ETF_PROXY');
    expect(res.matchedSymbol).toBe('SPY');
    expect(res.proxyReason).toContain('SPYx');
    expect(res.stockDetail?.symbol).toBe('SPY');
  });

  it('returns HTTP-200 tier UNLISTED cleanly for unrecognized barcode "000000000000"', async () => {
    const res = await service.identify({ barcode: '000000000000' });

    expect(res.tier).toBe('UNLISTED');
    expect(res.matchedSymbol).toBeUndefined();
    expect(res.stockDetail).toBeUndefined();
  });
});
