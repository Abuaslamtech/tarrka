import {
  transact,
  type Web3MobileWallet,
} from '@solana-mobile/mobile-wallet-adapter-protocol-web3js';
import { PublicKey, Transaction, VersionedTransaction } from '@solana/web3.js';
import bs58 from 'bs58';
import { useCallback } from 'react';
import { useLoaderStore } from '@/store/useLoaderStore';
import { useWalletStore } from '@/store/useWalletStore';

const APP_IDENTITY = {
  name: 'AfterHours',
  uri: 'https://afterhours.solana.com',
  icon: 'favicon.ico',
};

export type MwaActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

function decodeMwaAddress(address: string): string {
  try {
    return new PublicKey(address).toBase58();
  } catch {
    const bytes = Uint8Array.from(Buffer.from(address, 'base64'));
    return new PublicKey(bytes).toBase58();
  }
}

function formatMwaError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/declined|cancel|rejected|dismissed/i.test(message)) {
    return 'Wallet request cancelled. Your inputs are preserved.';
  }
  if (/no installed wallet|not found|activity/i.test(message)) {
    return 'No Solana Mobile wallet found. Install Phantom, Solflare, or Solana Fake Wallet.';
  }
  return message || 'Wallet action failed.';
}

async function authorizeWallet(wallet: Web3MobileWallet): Promise<{
  publicKey: string;
  authToken: string;
}> {
  const existingAuthToken = useWalletStore.getState().authToken;
  const chain =
    useWalletStore.getState().networkMode === 'mainnet' ? 'solana:mainnet' : 'solana:devnet';

  const authResult = await wallet.authorize({
    chain,
    identity: APP_IDENTITY,
    ...(existingAuthToken ? { auth_token: existingAuthToken } : {}),
  });

  const firstAccount = authResult.accounts[0];
  if (!firstAccount) {
    throw new Error('Wallet returned no authorized accounts');
  }

  const publicKey = decodeMwaAddress(firstAccount.address);
  useWalletStore.getState().setSession(publicKey, authResult.auth_token);
  return { publicKey, authToken: authResult.auth_token };
}

export async function connectWithMwa(): Promise<MwaActionResult<string>> {
  const loader = useLoaderStore.getState();
  const walletStore = useWalletStore.getState();
  walletStore.setConnectState('connecting');
  loader.show('Connecting Solana wallet...');

  try {
    const publicKey = await transact(async (wallet) => {
      const { publicKey: pk } = await authorizeWallet(wallet);
      return pk;
    });
    return { ok: true, data: publicKey };
  } catch (error) {
    walletStore.setConnectState(walletStore.publicKey ? 'connected' : 'disconnected');
    return { ok: false, error: formatMwaError(error) };
  } finally {
    loader.hide();
  }
}

export async function disconnectWithMwa(): Promise<void> {
  const authToken = useWalletStore.getState().authToken;
  if (authToken) {
    try {
      await transact(async (wallet) => {
        await wallet.deauthorize({ auth_token: authToken });
      });
    } catch {
      // Clear local session even if wallet deauthorize fails
    }
  }
  useWalletStore.getState().clearSession();
}

export async function signMessageWithMwa(message: string): Promise<MwaActionResult<string>> {
  const loader = useLoaderStore.getState();
  loader.show('Waiting for wallet signature...');

  try {
    const signatureBase58 = await transact(async (wallet) => {
      const { publicKey } = await authorizeWallet(wallet);
      const encoded = Uint8Array.from(Buffer.from(message, 'utf8'));
      const signatures = await wallet.signMessages({
        addresses: [Buffer.from(new PublicKey(publicKey).toBytes()).toString('base64')],
        payloads: [encoded],
      });
      return bs58.encode(Uint8Array.from(signatures[0]));
    });
    return { ok: true, data: signatureBase58 };
  } catch (error) {
    return { ok: false, error: formatMwaError(error) };
  } finally {
    loader.hide();
  }
}

export async function signDevnetTransactionWithMwa(
  serializedTxBase64: string,
): Promise<MwaActionResult<string>> {
  const loader = useLoaderStore.getState();
  loader.show('Approve Devnet test order in wallet...');

  try {
    const signedBase64 = await transact(async (wallet) => {
      await authorizeWallet(wallet);
      const tx = Transaction.from(Buffer.from(serializedTxBase64, 'base64'));
      const signedTxs = await wallet.signTransactions({
        transactions: [tx],
      });
      const signed = signedTxs[0];
      return Buffer.from(signed.serialize({ requireAllSignatures: false })).toString('base64');
    });
    return { ok: true, data: signedBase64 };
  } catch (error) {
    return { ok: false, error: formatMwaError(error) };
  } finally {
    loader.hide();
  }
}

export async function signAndSendMainnetTransactionWithMwa(
  serializedTxBase64: string,
): Promise<MwaActionResult<string>> {
  const loader = useLoaderStore.getState();
  loader.show('Confirm swap in Solana wallet...');

  try {
    const signature = await transact(async (wallet) => {
      await authorizeWallet(wallet);
      const rawBytes = Uint8Array.from(Buffer.from(serializedTxBase64, 'base64'));
      const tx = VersionedTransaction.deserialize(rawBytes);
      const signatures = await wallet.signAndSendTransactions({
        transactions: [tx],
      });
      return bs58.encode(Uint8Array.from(Buffer.from(signatures[0])));
    });
    return { ok: true, data: signature };
  } catch (error) {
    return { ok: false, error: formatMwaError(error) };
  } finally {
    loader.hide();
  }
}

export function useMobileWalletSession() {
  const publicKey = useWalletStore((s) => s.publicKey);
  const networkMode = useWalletStore((s) => s.networkMode);
  const connectState = useWalletStore((s) => s.connectState);
  const setNetworkMode = useWalletStore((s) => s.setNetworkMode);

  const connect = useCallback(() => connectWithMwa(), []);
  const disconnect = useCallback(() => disconnectWithMwa(), []);
  const signMessage = useCallback((message: string) => signMessageWithMwa(message), []);
  const signDevnetTransaction = useCallback(
    (txBase64: string) => signDevnetTransactionWithMwa(txBase64),
    [],
  );
  const signAndSendMainnetTransaction = useCallback(
    (txBase64: string) => signAndSendMainnetTransactionWithMwa(txBase64),
    [],
  );

  return {
    publicKey,
    networkMode,
    connectState,
    setNetworkMode,
    connect,
    disconnect,
    signMessage,
    signDevnetTransaction,
    signAndSendMainnetTransaction,
  };
}
