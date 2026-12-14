import AsyncStorage from '@react-native-async-storage/async-storage'
import { DevnetTradeRecord, NetworkMode } from '@/types/api'
import { INITIAL_TILT_GUARD_STATE, TiltGuardState } from '@/utils/tiltGuard'

const KEYS = {
  WALLET_SESSION: 'tarkka:wallet_session',
  ONBOARDING_COMPLETE: 'tarkka:onboarding_complete',
  NETWORK_MODE: 'tarkka:network_mode',
  DEVNET_TRADES: 'tarkka:devnet_trades',
  TILT_GUARD: 'tarkka:tilt_guard',
} as const

export async function loadOnboardingComplete(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEYS.ONBOARDING_COMPLETE)) === 'true'
  } catch {
    return false
  }
}

export async function saveOnboardingComplete(): Promise<void> {
  await AsyncStorage.setItem(KEYS.ONBOARDING_COMPLETE, 'true')
}

export interface StoredWalletSession {
  publicKey: string
  authToken: string
}

export async function loadWalletSession(): Promise<StoredWalletSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.WALLET_SESSION)
    return raw ? (JSON.parse(raw) as StoredWalletSession) : null
  } catch {
    return null
  }
}

export async function saveWalletSession(session: StoredWalletSession | null): Promise<void> {
  if (!session) {
    await AsyncStorage.removeItem(KEYS.WALLET_SESSION)
    return
  }
  await AsyncStorage.setItem(KEYS.WALLET_SESSION, JSON.stringify(session))
}

export async function loadNetworkMode(): Promise<NetworkMode> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.NETWORK_MODE)
    return raw === 'mainnet' ? 'mainnet' : 'devnet'
  } catch {
    return 'devnet'
  }
}

export async function saveNetworkMode(mode: NetworkMode): Promise<void> {
  await AsyncStorage.setItem(KEYS.NETWORK_MODE, mode)
}

export async function getDevnetTrades(): Promise<DevnetTradeRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.DEVNET_TRADES)
    return raw ? (JSON.parse(raw) as DevnetTradeRecord[]) : []
  } catch {
    return []
  }
}

export async function saveDevnetTrade(record: DevnetTradeRecord): Promise<DevnetTradeRecord[]> {
  const existing = await getDevnetTrades()
  const updated = [record, ...existing].slice(0, 50)
  await AsyncStorage.setItem(KEYS.DEVNET_TRADES, JSON.stringify(updated))
  return updated
}

export async function loadTiltGuardState(): Promise<TiltGuardState> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.TILT_GUARD)
    if (!raw) return INITIAL_TILT_GUARD_STATE
    return { ...INITIAL_TILT_GUARD_STATE, ...(JSON.parse(raw) as Partial<TiltGuardState>) }
  } catch {
    return INITIAL_TILT_GUARD_STATE
  }
}

export async function saveTiltGuardState(state: TiltGuardState): Promise<void> {
  await AsyncStorage.setItem(KEYS.TILT_GUARD, JSON.stringify(state))
}
