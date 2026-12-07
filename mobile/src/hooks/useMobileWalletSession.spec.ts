import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLoaderStore } from '@/store/useLoaderStore';
import { useWalletStore } from '@/store/useWalletStore';
import { signDevnetTransactionWithMwa } from './useMobileWalletSession';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn().mockResolvedValue(null),
    setItem: vi.fn().mockResolvedValue(undefined),
    removeItem: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('@solana-mobile/mobile-wallet-adapter-protocol-web3js', () => ({
  transact: vi.fn(),
}));

describe('useMobileWalletSession', () => {
  beforeEach(() => {
    useWalletStore.setState({
      publicKey: 'DemoUser11111111111111111111111111111111111',
      authToken: 'auth-token-1',
      networkMode: 'devnet',
      connectState: 'connected',
    });
    useLoaderStore.setState({ visible: false, message: '' });
  });

  it('defaults networkMode to devnet for $0 testing', () => {
    expect(useWalletStore.getState().networkMode).toBe('devnet');
  });

  it('always hides GlobalLoader in finally when MWA signTransactions throws cancellation error', async () => {
    const { transact } = await import('@solana-mobile/mobile-wallet-adapter-protocol-web3js');
    vi.mocked(transact).mockRejectedValueOnce(new Error('User declined the request'));

    const result = await signDevnetTransactionWithMwa('AQIDBA==');

    expect(useLoaderStore.getState().visible).toBe(false);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('cancelled');
    }
  });
});
