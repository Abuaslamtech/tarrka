import { BadRequestException } from '@nestjs/common';
import { vi } from 'vitest';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { MarketsService } from '../markets/markets.service.js';
import { DevnetRelayerService } from './devnet-relayer.service.js';
import { JupiterService } from './jupiter.service.js';
import { TradeService } from './trade.service.js';

describe('TradeService', () => {
  const mockMarkets = {
    getStockDetail: vi.fn(),
  };
  const mockJupiter = {
    getQuote: vi.fn(),
    getSolUsdPrice: vi.fn().mockResolvedValue(57.24),
    buildSwapTransaction: vi.fn(),
  };
  const mockRelayer = {
    buildDevnetMemoTransaction: vi.fn(),
    submitDevnetMemoTransaction: vi.fn(),
  };
  const mockCoingecko = {
    getTokensMulti: vi.fn(),
  };

  let service: TradeService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TradeService(
      mockMarkets as unknown as MarketsService,
      mockJupiter as unknown as JupiterService,
      mockRelayer as unknown as DevnetRelayerService,
      mockCoingecko as unknown as CoingeckoService,
    );

    mockMarkets.getStockDetail.mockResolvedValue({
      symbol: 'NVDA',
      name: 'NVIDIA Corporation',
      onchainPriceUsd: 142.5,
      referencePriceUsd: 145.0,
      spreadPct: -1.7241,
      buyStatus: 'ON_SALE',
      sellStatus: 'DISCOUNT_WARNING',
      primaryTokenSymbol: 'NVDAx',
      primaryMint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
      recommendedIssuer: {
        issuerId: 'xstocks',
        tokenSymbol: 'NVDAx',
        solanaMint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
        decimals: 8,
        onchainPriceUsd: 142.5,
        spreadPct: -1.7241,
      },
      issuers: [
        {
          issuerId: 'xstocks',
          tokenSymbol: 'NVDAx',
          solanaMint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
          decimals: 8,
          onchainPriceUsd: 142.5,
          spreadPct: -1.7241,
        },
      ],
    });
  });

  it('builds a BUY quote (USDC -> stock mint) on mainnet via Jupiter', async () => {
    mockJupiter.getQuote.mockResolvedValue({
      inAmount: '10000000',
      outAmount: '7017543',
      otherAmountThreshold: '6947367',
      priceImpactPct: '0.08',
    });

    const quote = await service.getQuote({
      symbol: 'NVDA',
      side: 'BUY',
      amount: 10,
      payAsset: 'USDC',
      network: 'mainnet',
    });

    expect(mockJupiter.getQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        inputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        outputMint: 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh',
        amountAtomic: '10000000',
      }),
    );
    expect(quote.fairPriceStatus).toBe('ON_SALE');
    expect(quote.outAmount).toBe('7017543');
    expect(quote.outputDecimals).toBe(8);
  });

  it('builds a SELL quote (stock mint -> USDC) on devnet without calling Jupiter', async () => {
    const quote = await service.getQuote({
      symbol: 'NVDA',
      side: 'SELL',
      amount: 0.5,
      payAsset: 'USDC',
      network: 'devnet',
    });

    expect(mockJupiter.getQuote).not.toHaveBeenCalled();
    expect(quote.fairPriceStatus).toBe('DISCOUNT_WARNING');
    expect(Number(quote.outAmount)).toBeGreaterThan(0);
    expect(quote.outputDecimals).toBe(6);
  });

  it('rejects amount <= 0', async () => {
    await expect(
      service.getQuote({
        symbol: 'NVDA',
        side: 'BUY',
        amount: 0,
        payAsset: 'USDC',
        network: 'devnet',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('quotes arbitrary mint via Jupiter without calling MarketsService', async () => {
    mockJupiter.getQuote.mockResolvedValue({
      inAmount: '50000000',
      outAmount: '2700000000000',
      otherAmountThreshold: '2673000000000',
      priceImpactPct: '0.01',
    });

    const quote = await service.getQuote({
      symbol: 'BONK',
      mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      decimals: 5,
      side: 'BUY',
      amount: 50,
      payAsset: 'USDC',
      network: 'mainnet',
    });

    expect(mockMarkets.getStockDetail).not.toHaveBeenCalled();
    expect(quote.fairPriceStatus).toBe('LIVE_QUOTE');
    expect(quote.tokenSymbol).toBe('BONK');
    expect(quote.outputDecimals).toBe(5);
  });
});
