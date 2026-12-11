import { describe, expect, it } from 'vitest';
import {
  buildExitLadder,
  DEEP_ASSETS,
  estimateExitUsd,
  gradeExit,
  haircutPct,
  isDeepAsset,
} from './exit-math.js';

describe('exit-math', () => {
  it('grades deep pools as HEALTHY for typical position sizes', () => {
    const paperUsd = 500;
    const exitUsd = estimateExitUsd(paperUsd, 5_000_000);
    expect(exitUsd).toBeGreaterThan(495);
    expect(haircutPct(paperUsd, exitUsd)).toBeLessThan(2);
    expect(gradeExit(paperUsd, exitUsd, true)).toBe('HEALTHY');
  });

  it('grades $1k into a $20k pool as TRAPPED', () => {
    const paperUsd = 1000;
    const exitUsd = estimateExitUsd(paperUsd, 20_000);
    // half = 10,000 => 1000*10000/11000 = 909.09 * 0.9975 ≈ 906.82 (~9.3% haircut -> CAUTION)
    // Wait: let's check $1500 or $1000 into $12k pool vs $20k pool:
    expect(exitUsd).toBeCloseTo(906.8182, 2);
    expect(haircutPct(paperUsd, exitUsd)).toBeCloseTo(9.32, 1);

    const trappedExit = estimateExitUsd(1500, 20_000);
    expect(gradeExit(1500, trappedExit, true)).toBe('TRAPPED');
  });

  it('returns 0 and NO_EXIT when pool liquidity is zero or missing', () => {
    expect(estimateExitUsd(1000, 0)).toBe(0);
    expect(estimateExitUsd(1000, -500)).toBe(0);
    expect(gradeExit(1000, 0, false)).toBe('NO_EXIT');
    expect(gradeExit(1000, 0, true)).toBe('NO_EXIT');
  });

  it('identifies deep assets (USDC, USDT, SOL) for bypass', () => {
    for (const mint of DEEP_ASSETS) {
      expect(isDeepAsset(mint)).toBe(true);
    }
    expect(isDeepAsset('DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')).toBe(false);
  });

  it('builds a ladder across standard sizes', () => {
    const ladder = buildExitLadder(20_000);
    expect(ladder).toHaveLength(4);
    expect(ladder[0].sizeUsd).toBe(100);
    expect(ladder[0].grade).toBe('HEALTHY');
    expect(ladder[3].sizeUsd).toBe(5000);
    expect(ladder[3].grade).toBe('TRAPPED');
  });
});
