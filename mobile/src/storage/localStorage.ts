import AsyncStorage from '@react-native-async-storage/async-storage';
import { DevnetTradeRecord, NetworkMode } from '@/types/api';

const KEYS = {
  WALLET_SESSION: 'afterhours:wallet_session',
  NETWORK_MODE: 'afterhours:network_mode',
  DEVNET_TRADES: 'afterhours:devnet_trades',
} as const;

export interface StoredWalletSession {
  publicKey: string;
  authToken: string;
}

export async function loadWalletSession(): Promise<StoredWalletSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.WALLET_SESSION);
    return raw ? (JSON.parse(raw) as StoredWalletSession) : null;
  } catch {
    return null;
  }
}

export async function saveWalletSession(session: StoredWalletSession | null): Promise<void> {
  if (!session) {
    await AsyncStorage.removeItem(KEYS.WALLET_SESSION);
    return;
  }
  await AsyncStorage.setItem(KEYS.WALLET_SESSION, JSON.stringify(session));
}

export async function loadNetworkMode(): Promise<NetworkMode> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.NETWORK_MODE);
    return raw === 'mainnet' ? 'mainnet' : 'devnet';
  } catch {
    return 'devnet';
  }
}

export async function saveNetworkMode(mode: NetworkMode): Promise<void> {
  await AsyncStorage.setItem(KEYS.NETWORK_MODE, mode);
}

export async function getDevnetTrades(): Promise<DevnetTradeRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.DEVNET_TRADES);
    return raw ? (JSON.parse(raw) as DevnetTradeRecord[]) : [];
  } catch {
    return [];
  }
}

export async function saveDevnetTrade(record: DevnetTradeRecord): Promise<DevnetTradeRecord[]> {
  const existing = await getDevnetTrades();
  const updated = [record, ...existing].slice(0, 50);
  await AsyncStorage.setItem(KEYS.DEVNET_TRADES, JSON.stringify(updated));
  return updated;
}
