import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLoaderStore } from '@/store/useLoaderStore';
import { useWalletStore } from '@/store/useWalletStore';
import {
  canSubmitTrade,
  computeSellAmountFromPercent,
  executeTradeFlow,
} from './useTrade';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue('[]'),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@/services/tradeService', () => ({
  fetchTradeQuote: vi.fn(),
  buildMainnetSwap: vi.fn(),
  buildDevnetTestTx: vi.fn(),
  submitDevnetTestTx: vi.fn(),
}));

vi.mock('@/hooks/useMobileWalletSession', () => ({
  signDevnetTransactionWithMwa: vi.fn(),
  signAndSendMainnetTransactionWithMwa: vi.fn(),
}));

describe('useTrade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useWalletStore.setState({
      publicKey: 'UserWallet111111111111111111111111111111111',
      authToken: 'token-1',
      networkMode: 'devnet',
      connectState: 'connected',
    });
    useLoaderStore.setState({ visible: false, message: '' });
  });

  it('disables Sell submission and prevents NaN when user stock balance is 0', () => {
    const qty = computeSellAmountFromPercent(0, 50);
    expect(qty).toBe(0);
    expect(Number.isNaN(qty)).toBe(false);
    expect(canSubmitTrade({ side: 'SELL', amount: qty, availableBalance: 0 })).toBe(false);
    expect(canSubmitTrade({ side: 'SELL', amount: 0.5, availableBalance: 0 })).toBe(false);
    expect(canSubmitTrade({ side: 'SELL', amount: 0.5, availableBalance: 1.0 })).toBe(true);
  });

  it('executes Sponsored Devnet Buy flow: build-devnet-test -> MWA signTransactions -> submit-devnet-test -> hides loader', async () => {
    const tradeService = await import('@/services/tradeService');
    const mwa = await import('@/hooks/useMobileWalletSession');

    vi.mocked(tradeService.buildDevnetTestTx).mockResolvedValueOnce({
      serializedTransactionBase64: 'UNSIGNED_TX',
      memoText: 'AfterHours|BUY|NVDA|10USDC|spread:-1.80%',
      sponsorPublicKey: 'Sponsor111',
    });
    vi.mocked(mwa.signDevnetTransactionWithMwa).mockResolvedValueOnce({
      ok: true,
      data: 'SIGNED_TX',
    });
    vi.mocked(tradeService.submitDevnetTestTx).mockResolvedValueOnce({
      signature: '5DevnetSig111',
      explorerUrl: 'https://explorer.solana.com/tx/5DevnetSig111?cluster=devnet',
      memoText: 'AfterHours|BUY|NVDA|10USDC|spread:-1.80%',
    });

    const result = await executeTradeFlow({
      symbol: 'NVDA',
      tokenSymbol: 'NVDAx',
      side: 'BUY',
      amount: 10,
      payAsset: 'USDC',
      network: 'devnet',
      spreadPct: -1.8,
      tokenQuantityEstimate: 0.07,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.signature).toBe('5DevnetSig111');
      expect(result.explorerUrl).toContain('?cluster=devnet');
    }
    expect(useLoaderStore.getState().visible).toBe(false);
  });

  it('clears GlobalLoader in finally and preserves input state if user cancels MWA signature', async () => {
    const tradeService = await import('@/services/tradeService');
    const mwa = await import('@/hooks/useMobileWalletSession');

    vi.mocked(tradeService.buildDevnetTestTx).mockResolvedValueOnce({
      serializedTransactionBase64: 'UNSIGNED_TX',
      memoText: 'AfterHours|BUY|NVDA|10USDC|spread:-1.80%',
      sponsorPublicKey: 'Sponsor111',
    });
    vi.mocked(mwa.signDevnetTransactionWithMwa).mockResolvedValueOnce({
      ok: false,
      error: 'Wallet request cancelled. Your inputs are preserved.',
    });

    const result = await executeTradeFlow({
      symbol: 'NVDA',
      tokenSymbol: 'NVDAx',
      side: 'BUY',
      amount: 10,
      payAsset: 'USDC',
      network: 'devnet',
      spreadPct: -1.8,
      tokenQuantityEstimate: 0.07,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('cancelled');
    }
    expect(useLoaderStore.getState().visible).toBe(false);
  });
});
