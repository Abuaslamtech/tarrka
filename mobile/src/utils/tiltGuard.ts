export interface TiltGuardSellEntry {
  mint: string;
  at: number;
}

export interface TiltGuardBuyEntry {
  at: number;
}

export interface TiltGuardPnlBaseline {
  date: string; // YYYY-MM-DD local date
  realizedPnlUsd: number;
}

export interface TiltGuardState {
  enabled: boolean;
  lastSells: TiltGuardSellEntry[];
  buys: TiltGuardBuyEntry[];
  dailyLossLimitUsd: number | null;
  pnlBaseline: TiltGuardPnlBaseline | null;
  manualLockUntil: number | null;
}

export interface TiltGuardEvaluation {
  allowed: boolean;
  reason: string | null;
  unlockAt: number | null;
}

export const REBUY_COOLDOWN_MS = 30 * 60_000;
export const BUY_STREAK_WINDOW_MS = 60 * 60_000;
export const BUY_STREAK_COOLDOWN_MS = 30 * 60_000;
export const BUY_STREAK_MAX = 3;

export const INITIAL_TILT_GUARD_STATE: TiltGuardState = {
  enabled: true,
  lastSells: [],
  buys: [],
  dailyLossLimitUsd: null,
  pnlBaseline: null,
  manualLockUntil: null,
};

export function getLocalDateKey(nowMs: number = Date.now()): string {
  const d = new Date(nowMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNextLocalMidnight(nowMs: number = Date.now()): number {
  const d = new Date(nowMs);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

export function evaluateBuy(
  state: TiltGuardState,
  params: {
    mint?: string | null;
    now?: number;
    currentRealizedPnlUsd?: number | null;
  },
): TiltGuardEvaluation {
  if (!state.enabled) {
    return { allowed: true, reason: null, unlockAt: null };
  }

  const now = params.now ?? Date.now();

  // (d) Manual lock
  if (state.manualLockUntil && state.manualLockUntil > now) {
    return {
      allowed: false,
      reason: 'Manual TiltGuard lockout active',
      unlockAt: state.manualLockUntil,
    };
  }

  // (a) Rebuy lock: exited the same mint within 30 minutes
  if (params.mint) {
    const recentSell = state.lastSells.find(
      (s) => s.mint === params.mint && now - s.at < REBUY_COOLDOWN_MS,
    );
    if (recentSell) {
      const minsAgo = Math.max(0, Math.floor((now - recentSell.at) / 60_000));
      return {
        allowed: false,
        reason: `Rebuy lock: you exited this ${minsAgo} min ago`,
        unlockAt: recentSell.at + REBUY_COOLDOWN_MS,
      };
    }
  }

  // (b) Buy streak: 3+ buys in last 60 min -> 30-min cooldown from 3rd most recent buy
  const recentBuys = state.buys
    .filter((b) => now - b.at <= BUY_STREAK_WINDOW_MS)
    .sort((a, b) => b.at - a.at);
  if (recentBuys.length >= BUY_STREAK_MAX) {
    const thirdBuy = recentBuys[BUY_STREAK_MAX - 1];
    const unlockAt = thirdBuy.at + BUY_STREAK_COOLDOWN_MS;
    if (unlockAt > now) {
      return {
        allowed: false,
        reason: 'TiltGuard cooldown: 3+ buys in the last hour',
        unlockAt,
      };
    }
  }

  // (c) Daily loss limit
  if (
    state.dailyLossLimitUsd !== null &&
    state.dailyLossLimitUsd > 0 &&
    state.pnlBaseline &&
    state.pnlBaseline.date === getLocalDateKey(now) &&
    params.currentRealizedPnlUsd !== null &&
    params.currentRealizedPnlUsd !== undefined &&
    Number.isFinite(params.currentRealizedPnlUsd)
  ) {
    const delta = params.currentRealizedPnlUsd - state.pnlBaseline.realizedPnlUsd;
    if (delta <= -state.dailyLossLimitUsd) {
      return {
        allowed: false,
        reason: `Daily loss limit of $${state.dailyLossLimitUsd.toFixed(0)} reached`,
        unlockAt: getNextLocalMidnight(now),
      };
    }
  }

  return { allowed: true, reason: null, unlockAt: null };
}

export function recordBuy(state: TiltGuardState, now: number = Date.now()): TiltGuardState {
  const cutoff = now - BUY_STREAK_WINDOW_MS;
  const pruned = state.buys.filter((b) => b.at >= cutoff);
  return {
    ...state,
    buys: [...pruned, { at: now }].slice(-20),
  };
}

export function recordSell(
  state: TiltGuardState,
  mint: string,
  now: number = Date.now(),
): TiltGuardState {
  const cutoff = now - REBUY_COOLDOWN_MS;
  const filtered = state.lastSells.filter((s) => s.at >= cutoff && s.mint !== mint);
  return {
    ...state,
    lastSells: [...filtered, { mint, at: now }].slice(-30),
  };
}

export function withDailyPnlBaseline(
  state: TiltGuardState,
  realizedPnlUsd: number,
  now: number = Date.now(),
): TiltGuardState {
  const today = getLocalDateKey(now);
  if (state.pnlBaseline?.date === today) {
    return state;
  }
  return {
    ...state,
    pnlBaseline: {
      date: today,
      realizedPnlUsd,
    },
  };
}
