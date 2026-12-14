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
  | {
      ok: true;
      signature: string;
      explorerUrl: string;
      memoText?: string;
      confirmation: 'confirmed' | 'pending';
    }
  | { ok: false; error: string; signature?: string; explorerUrl?: string };

export function getTradeFailureGuidance(error: string): { title: string; nextStep: string } {
  const value = error.toLowerCase();
  if (/cancel|declin|reject|dismiss/.test(value)) {
    return {
      title: 'Wallet approval was cancelled',
      nextStep: 'No retry is needed unless you still want to place this trade.',
    };
  }
  if (/no route|route not found|could not find route|quote failed.*(400|404)/.test(value)) {
    return {
      title: 'No usable swap route was returned',
      nextStep: 'Refresh the quote or try a smaller amount. Do not retry until a new quote appears.',
    };
  }
  if (/blockhash|expired|last valid block height/.test(value)) {
    return {
      title: 'The transaction may have expired before landing',
      nextStep: 'Refresh the quote and review the new receive amount before trying again.',
    };
  }
  if (/insufficient.*(lamport|fund|balance|sol)|not enough sol/.test(value)) {
    return {
      title: 'The wallet may not have enough SOL for fees or account setup',
      nextStep: 'Check the wallet balance and approval prompt before attempting another trade.',
    };
  }
  if (/failed on-chain/.test(value)) {
    return {
      title: 'The transaction failed on-chain',
      nextStep: 'Inspect the signature and any fee charged before retrying.',
    };
  }
  return {
    title: 'Tarkka could not identify the failure cause',
    nextStep: 'Check the transaction status or explorer link before retrying.',
  };
}

async function waitForMainnetConfirmation(
  connection: Connection,
  signature: string,
): Promise<'confirmed' | 'pending' | { error: string }> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const result = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const status = result.value[0];
    if (status?.err) {
      return { error: `The transaction failed on-chain: ${JSON.stringify(status.err)}` };
    }
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') {
      return 'confirmed';
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  return 'pending';
}

export async function refreshMainnetConfirmation(signature: string): Promise<ExecuteTradeResult> {
  const endpoint = process.env.EXPO_PUBLIC_SOLANA_MAINNET_RPC_URL ?? clusterApiUrl('mainnet-beta');
  const connection = new Connection(endpoint, 'confirmed');
  try {
    const status = await connection.getSignatureStatuses([signature], {
      searchTransactionHistory: true,
    });
    const value = status.value[0];
    const explorerUrl = `https://explorer.solana.com/tx/${signature}`;
    if (value?.err) {
      return {
        ok: false,
        error: `The transaction failed on-chain: ${JSON.stringify(value.err)}`,
        signature,
        explorerUrl,
      };
    }
    if (value?.confirmationStatus === 'confirmed' || value?.confirmationStatus === 'finalized') {
      return { ok: true, signature, explorerUrl, confirmation: 'confirmed' };
    }
    return { ok: true, signature, explorerUrl, confirmation: 'pending' };
  } catch {
    return {
      ok: true,
      signature,
      explorerUrl: `https://explorer.solana.com/tx/${signature}`,
      confirmation: 'pending',
    };
  }
}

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
        // The devnet relayer submits the memo but does not wait for confirmation.
        confirmation: 'pending',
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
    let confirmation: 'confirmed' | 'pending';
    try {
      const endpoint =
        process.env.EXPO_PUBLIC_SOLANA_MAINNET_RPC_URL ?? clusterApiUrl('mainnet-beta');
      const outcome = await waitForMainnetConfirmation(new Connection(endpoint, 'confirmed'), sent.data);
      if (typeof outcome === 'object') {
        return { ok: false, error: outcome.error, signature: sent.data, explorerUrl };
      }
      confirmation = outcome;
    } catch {
      // A status RPC outage must not turn a submitted transaction into a reported failure.
      confirmation = 'pending';
    }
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

    if (confirmation === 'confirmed') {
      if (params.side === 'BUY') {
        useTiltGuardStore.getState().recordBuy();
      } else if (params.mint) {
        useTiltGuardStore.getState().recordSell(params.mint);
      }
    }

    return {
      ok: true,
      signature: sent.data,
      explorerUrl,
      confirmation,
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
