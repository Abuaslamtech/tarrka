import { describe, expect, it } from 'vitest';
import {
  evaluateBuy,
  getLocalDateKey,
  INITIAL_TILT_GUARD_STATE,
  recordBuy,
  recordSell,
  REBUY_COOLDOWN_MS,
} from './tiltGuard';

const MINT_A = 'DzKbm41ZuztSpwjddZJ9LnKfPm8fgHEheiqQBxKK2PCn';

describe('tiltGuard', () => {
  it('blocks rebuy of the same mint within 30 minutes of selling', () => {
    const now = new Date(2026, 11, 11, 12, 0, 0).getTime();
    const afterSell = recordSell(INITIAL_TILT_GUARD_STATE, MINT_A, now - 12 * 60_000);

    const res = evaluateBuy(afterSell, { mint: MINT_A, now });
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain('12 min ago');
    expect(res.unlockAt).toBe(now - 12 * 60_000 + REBUY_COOLDOWN_MS);

    const allowedOther = evaluateBuy(afterSell, { mint: 'OtherMint111111111111111111111111', now });
    expect(allowedOther.allowed).toBe(true);
  });

  it('triggers a 30-min cooldown after 3 buys in 60 minutes', () => {
    const t0 = new Date(2026, 11, 11, 12, 0, 0).getTime();
    let state = recordBuy(INITIAL_TILT_GUARD_STATE, t0);
    state = recordBuy(state, t0 + 5 * 60_000);
    state = recordBuy(state, t0 + 10 * 60_000);

    const blocked = evaluateBuy(state, { mint: MINT_A, now: t0 + 15 * 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain('3+ buys');

    const unblocked = evaluateBuy(state, { mint: MINT_A, now: t0 + 31 * 60_000 });
    expect(unblocked.allowed).toBe(true);
  });

  it('locks buying until midnight when daily loss limit is hit', () => {
    const now = new Date(2026, 11, 11, 15, 0, 0).getTime();
    const state = {
      ...INITIAL_TILT_GUARD_STATE,
      dailyLossLimitUsd: 100,
      pnlBaseline: { date: getLocalDateKey(now), realizedPnlUsd: 200 },
    };

    const blocked = evaluateBuy(state, { mint: MINT_A, now, currentRealizedPnlUsd: 90 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain('$100');
  });

  it('enforces manual lockout and allows everything when disabled', () => {
    const now = new Date(2026, 11, 11, 15, 0, 0).getTime();
    const locked = {
      ...INITIAL_TILT_GUARD_STATE,
      manualLockUntil: now + 3_600_000,
    };
    expect(evaluateBuy(locked, { mint: MINT_A, now }).allowed).toBe(false);

    const disabled = { ...locked, enabled: false };
    expect(evaluateBuy(disabled, { mint: MINT_A, now }).allowed).toBe(true);
  });
});
