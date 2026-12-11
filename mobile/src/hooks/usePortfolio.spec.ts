import { describe, expect, it, vi } from 'vitest';
import { DevnetTradeRecord } from '@/types/api';
import {
  aggregateDevnetPositions,
  resolvePortfolioQueryTarget,
  valueDevnetPositions,
} from './usePortfolio';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue('[]'),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('usePortfolio', () => {
  it('queries mode=demo when preview toggle is active even if connected wallet has $0 balance', () => {
    const target = resolvePortfolioQueryTarget({
      connectedPublicKey: null,
      demoPreviewEnabled: true,
    });

    expect(target.enabled).toBe(true);
    expect(target.mode).toBe('demo');
    expect(target.address).toBe('demo-preview');

    const connectedTarget = resolvePortfolioQueryTarget({
      connectedPublicKey: 'UserWallet111111111111111111111111111111111',
      demoPreviewEnabled: false,
    });
    expect(connectedTarget.enabled).toBe(true);
    expect(connectedTarget.mode).toBe('connected');
    expect(connectedTarget.address).toBe('UserWallet111111111111111111111111111111111');
  });

  it('merges local Devnet Test positions when in devnet mode without polluting Mainnet PnL totals', () => {
    const trades: DevnetTradeRecord[] = [
      {
        id: 'sig-1',
        symbol: 'NVDA',
        tokenSymbol: 'NVDAx',
        side: 'BUY',
        payAsset: 'USDC',
        payAmount: 10,
        tokenQuantity: 0.07,
        signature: 'sig-1',
        explorerUrl: 'https://explorer.solana.com/tx/sig-1?cluster=devnet',
        memoText: 'Tarkka|BUY|NVDA|10USDC|spread:-1.80%',
        createdAt: '2026-12-07T15:00:00.000Z',
      },
      {
        id: 'sig-2',
        symbol: 'NVDA',
        tokenSymbol: 'NVDAx',
        side: 'SELL',
        payAsset: 'USDC',
        payAmount: 0.02,
        tokenQuantity: 0.02,
        signature: 'sig-2',
        explorerUrl: 'https://explorer.solana.com/tx/sig-2?cluster=devnet',
        memoText: 'Tarkka|SELL|NVDA|0.02USDC|spread:1.20%',
        createdAt: '2026-12-07T15:05:00.000Z',
      },
    ];

    const devnetPositions = aggregateDevnetPositions(trades, 'devnet');
    expect(devnetPositions).toHaveLength(1);
    expect(devnetPositions[0].symbol).toBe('NVDA');
    expect(devnetPositions[0].netQuantity).toBeCloseTo(0.05, 6);

    const mainnetPositions = aggregateDevnetPositions(trades, 'mainnet');
    expect(mainnetPositions).toHaveLength(0);
  });

  it('values Devnet positions against live market prices with cost basis and unrealized PnL', () => {
    const trades: DevnetTradeRecord[] = [
      {
        id: 'sig-1',
        symbol: 'TSLA',
        tokenSymbol: 'TSLAX',
        side: 'BUY',
        payAsset: 'USDC',
        payAmount: 100,
        tokenQuantity: 0.25,
        signature: 'sig-1',
        explorerUrl: 'https://explorer.solana.com/tx/sig-1?cluster=devnet',
        memoText: 'Tarkka|BUY|TSLA|100USDC|spread:-1.00%',
        createdAt: '2026-12-07T15:00:00.000Z',
      },
    ];

    const positions = aggregateDevnetPositions(trades, 'devnet');
    const valuation = valueDevnetPositions(positions, [
      {
        symbol: 'TSLA',
        name: 'Tesla, Inc.',
        category: 'TECH',
        isEtf: false,
        onchainPriceUsd: 420,
        referencePriceUsd: 425,
        spreadPct: -1.18,
        buyStatus: 'ON_SALE',
        sellStatus: 'FAIR_PRICE',
        liquidityGrade: 'DEEP',
        volume24hUsd: 1_000_000,
        priceChange24hPct: 2.0,
        primaryTokenSymbol: 'TSLAX',
        primaryMint: 'mint-tsla',
      },
    ]);

    expect(valuation.totalCostBasisUsd).toBeCloseTo(100, 4);
    expect(valuation.totalValueUsd).toBeCloseTo(105, 4);
    expect(valuation.totalUnrealizedPnlUsd).toBeCloseTo(5, 4);
    expect(valuation.totalUnrealizedPnlPct).toBeCloseTo(5, 4);
  });
});
