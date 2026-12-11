import { Connection, LAMPORTS_PER_SOL, PublicKey, clusterApiUrl } from '@solana/web3.js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  connectWithMwa,
  signAndSendMainnetTransactionWithMwa,
  signDevnetTransactionWithMwa,
} from '@/hooks/useMobileWalletSession';
import {
  buildDevnetTestTx,
  buildMainnetSwap,
  fetchTradeQuote,
  submitDevnetTestTx,
  TradeQuoteParams,
} from '@/services/tradeService';
import { getDevnetTrades, saveDevnetTrade } from '@/storage/localStorage';
import { useLoaderStore } from '@/store/useLoaderStore';
import { useTiltGuardStore } from '@/store/useTiltGuardStore';
import { useWalletStore } from '@/store/useWalletStore';
import { NetworkMode } from '@/types/api';

export type ExecuteTradeResult =
  | { ok: true; signature: string; explorerUrl: string; memoText?: string }
  | { ok: false; error: string };

export interface ExecuteTradeParams {
  symbol: string;
  mint?: string;
  tokenSymbol: string;
  side: 'BUY' | 'SELL';
  amount: number;
  payAsset: 'USDC' | 'SOL';
  network: NetworkMode;
  spreadPct: number | null;
  tokenQuantityEstimate: number;
  rawJupiterQuote?: Record<string, unknown>;
}

export function computeSellAmountFromPercent(
  availableBalance: number,
  percent: number,
): number {
  if (!Number.isFinite(availableBalance) || availableBalance <= 0) {
    return 0;
  }
  const amount = (availableBalance * percent) / 100;
  return Number.isFinite(amount) ? Number(amount.toFixed(6)) : 0;
}

export function canSubmitTrade(params: {
  side: 'BUY' | 'SELL';
  amount: number;
  availableBalance?: number;
}): boolean {
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    return false;
  }
  if (params.side === 'SELL') {
    const bal = params.availableBalance ?? 0;
    return Number.isFinite(bal) && bal > 0 && params.amount <= bal;
  }
  return true;
}

export async function executeTradeFlow(
  params: ExecuteTradeParams,
): Promise<ExecuteTradeResult> {
  const loader = useLoaderStore.getState();
  let publicKey = useWalletStore.getState().publicKey;

  if (!publicKey) {
    const conn = await connectWithMwa();
    if (!conn.ok) {
      return { ok: false, error: conn.error };
    }
    publicKey = conn.data;
  }

  try {
    if (params.network === 'devnet') {
      loader.show('Preparing Sponsored Devnet order...');
      const built = await buildDevnetTestTx({
        userPublicKey: publicKey,
        symbol: params.symbol,
        side: params.side,
        amount: params.amount,
        payAsset: params.payAsset,
        spreadPct: params.spreadPct,
      });

      const signed = await signDevnetTransactionWithMwa(built.serializedTransactionBase64);
      if (!signed.ok) {
        return { ok: false, error: signed.error };
      }

      loader.show('Broadcasting to Solana Devnet...');
      const submitted = await submitDevnetTestTx({
        signedTransactionBase64: signed.data,
        userPublicKey: publicKey,
      });

      await saveDevnetTrade({
        id: submitted.signature,
        symbol: params.symbol,
        tokenSymbol: params.tokenSymbol,
        side: params.side,
        payAsset: params.payAsset,
        payAmount: params.amount,
        tokenQuantity: params.tokenQuantityEstimate,
        signature: submitted.signature,
        explorerUrl: submitted.explorerUrl,
        memoText: submitted.memoText,
        network: 'devnet',
        createdAt: new Date().toISOString(),
      });

      if (params.side === 'BUY') {
        useTiltGuardStore.getState().recordBuy();
      } else if (params.mint) {
        useTiltGuardStore.getState().recordSell(params.mint);
      }

      return {
        ok: true,
        signature: submitted.signature,
        explorerUrl: submitted.explorerUrl,
        memoText: submitted.memoText,
      };
    }

    if (!params.rawJupiterQuote) {
      return { ok: false, error: 'Missing Jupiter quote for Mainnet swap' };
    }

    loader.show('Building Jupiter swap...');
    const swap = await buildMainnetSwap({
      userPublicKey: publicKey,
      rawJupiterQuote: params.rawJupiterQuote,
    });

    const sent = await signAndSendMainnetTransactionWithMwa(swap.serializedTransactionBase64);
    if (!sent.ok) {
      return { ok: false, error: sent.error };
    }

    const explorerUrl = `https://explorer.solana.com/tx/${sent.data}`;
    await saveDevnetTrade({
      id: sent.data,
      symbol: params.symbol,
      tokenSymbol: params.tokenSymbol,
      side: params.side,
      payAsset: params.payAsset,
      payAmount: params.amount,
      tokenQuantity: params.tokenQuantityEstimate,
      signature: sent.data,
      explorerUrl,
      memoText: 'Jupiter Swap',
      network: 'mainnet',
      createdAt: new Date().toISOString(),
    });

    if (params.side === 'BUY') {
      useTiltGuardStore.getState().recordBuy();
    } else if (params.mint) {
      useTiltGuardStore.getState().recordSell(params.mint);
    }

    return {
      ok: true,
      signature: sent.data,
      explorerUrl,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Trade execution failed',
    };
  } finally {
    loader.hide();
  }
}

export function useTradeQuote(params: TradeQuoteParams | null) {
  return useQuery({
    queryKey: ['trade', 'quote', params],
    queryFn: () => fetchTradeQuote(params as TradeQuoteParams),
    enabled: Boolean(params && params.amount > 0),
  });
}

export function useDevnetStockBalance(symbol: string | null) {
  return useQuery({
    queryKey: ['trade', 'devnet-balance', symbol],
    queryFn: async () => {
      if (!symbol) return 0;
      const trades = await getDevnetTrades();
      return trades
        .filter(
          (t) =>
            (t.network ?? 'devnet') === 'devnet' &&
            t.symbol.toUpperCase() === symbol.toUpperCase(),
        )
        .reduce(
          (bal, t) => (t.side === 'BUY' ? bal + t.tokenQuantity : Math.max(0, bal - t.payAmount)),
          0,
        );
    },
    enabled: Boolean(symbol),
  });
}

export function useSolBalance(publicKey: string | null, networkMode: NetworkMode) {
  return useQuery({
    queryKey: ['trade', 'sol-balance', publicKey, networkMode],
    queryFn: async () => {
      if (!publicKey) return null;
      const endpoint =
        networkMode === 'devnet'
          ? (process.env.EXPO_PUBLIC_SOLANA_DEVNET_RPC_URL ?? clusterApiUrl('devnet'))
          : (process.env.EXPO_PUBLIC_SOLANA_MAINNET_RPC_URL ?? clusterApiUrl('mainnet-beta'));
      const conn = new Connection(endpoint, 'confirmed');
      const lamports = await conn.getBalance(new PublicKey(publicKey));
      return lamports / LAMPORTS_PER_SOL;
    },
    enabled: Boolean(publicKey),
    staleTime: 30_000,
  });
}

export function useExecuteTrade() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: executeTradeFlow,
    onSuccess: (res) => {
      if (res.ok) {
        void queryClient.invalidateQueries({ queryKey: ['trade', 'devnet-balance'] });
        void queryClient.invalidateQueries({ queryKey: ['portfolio'] });
      }
    },
  });
}
