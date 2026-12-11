import { create } from 'zustand';
import { loadTiltGuardState, saveTiltGuardState } from '@/storage/localStorage';
import {
  INITIAL_TILT_GUARD_STATE,
  recordBuy as reduceRecordBuy,
  recordSell as reduceRecordSell,
  TiltGuardState,
  withDailyPnlBaseline,
} from '@/utils/tiltGuard';

interface TiltGuardStoreState extends TiltGuardState {
  hydrated: boolean;
  currentRealizedPnlUsd: number | null;
  hydrate: () => Promise<void>;
  setEnabled: (enabled: boolean) => void;
  setDailyLossLimitUsd: (limitUsd: number | null) => void;
  setManualLockHours: (hours: number) => void;
  clearManualLock: () => void;
  recordBuy: () => void;
  recordSell: (mint: string) => void;
  syncRealizedPnl: (realizedPnlUsd: number) => void;
}

function toData(s: TiltGuardState): TiltGuardState {
  return {
    enabled: s.enabled,
    lastSells: s.lastSells,
    buys: s.buys,
    dailyLossLimitUsd: s.dailyLossLimitUsd,
    pnlBaseline: s.pnlBaseline,
    manualLockUntil: s.manualLockUntil,
  };
}

export const useTiltGuardStore = create<TiltGuardStoreState>((set, get) => ({
  ...INITIAL_TILT_GUARD_STATE,
  hydrated: false,
  currentRealizedPnlUsd: null,
  hydrate: async () => {
    const loaded = await loadTiltGuardState();
    set({ ...loaded, hydrated: true });
  },
  setEnabled: (enabled) => {
    const next = { ...toData(get()), enabled };
    set(next);
    void saveTiltGuardState(next);
  },
  setDailyLossLimitUsd: (dailyLossLimitUsd) => {
    const next = { ...toData(get()), dailyLossLimitUsd };
    set(next);
    void saveTiltGuardState(next);
  },
  setManualLockHours: (hours) => {
    const manualLockUntil = Date.now() + hours * 3_600_000;
    const next = { ...toData(get()), manualLockUntil };
    set(next);
    void saveTiltGuardState(next);
  },
  clearManualLock: () => {
    const next = { ...toData(get()), manualLockUntil: null };
    set(next);
    void saveTiltGuardState(next);
  },
  recordBuy: () => {
    const next = reduceRecordBuy(toData(get()));
    set(next);
    void saveTiltGuardState(next);
  },
  recordSell: (mint) => {
    const next = reduceRecordSell(toData(get()), mint);
    set(next);
    void saveTiltGuardState(next);
  },
  syncRealizedPnl: (realizedPnlUsd) => {
    const next = withDailyPnlBaseline(toData(get()), realizedPnlUsd);
    set({ ...next, currentRealizedPnlUsd: realizedPnlUsd });
    void saveTiltGuardState(next);
  },
}));
