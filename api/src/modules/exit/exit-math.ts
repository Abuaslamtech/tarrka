export type ExitGrade = 'HEALTHY' | 'CAUTION' | 'TRAPPED' | 'NO_EXIT';

export const DEEP_ASSETS = new Set<string>([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'So11111111111111111111111111111111111111112', // SOL
]);

const FEE_RATE = 0.0025; // 0.25% AMM swap fee

export function isDeepAsset(mint: string): boolean {
  return DEEP_ASSETS.has(mint.trim());
}

/**
 * Constant-product AMM cash-out estimate for selling `paperUsd` into a pool
 * with `poolLiquidityUsd` total reserve (half quote reserve, half base reserve),
 * minus a 0.25% pool fee.
 */
export function estimateExitUsd(paperUsd: number, poolLiquidityUsd: number): number {
  if (!Number.isFinite(paperUsd) || !Number.isFinite(poolLiquidityUsd)) {
    return 0;
  }
  if (paperUsd <= 0 || poolLiquidityUsd <= 0) {
    return 0;
  }

  const half = poolLiquidityUsd / 2;
  const rawOut = (paperUsd * half) / (half + paperUsd);
  const netOut = rawOut * (1 - FEE_RATE);
  return Number.isFinite(netOut) && netOut > 0 ? Number(netOut.toFixed(4)) : 0;
}

export function haircutPct(paperUsd: number, exitUsd: number): number {
  if (!Number.isFinite(paperUsd) || !Number.isFinite(exitUsd) || paperUsd <= 0) {
    return 0;
  }
  const clampedExit = Math.max(0, Math.min(paperUsd, exitUsd));
  const pct = ((paperUsd - clampedExit) / paperUsd) * 100;
  return Number.isFinite(pct) ? Number(pct.toFixed(2)) : 0;
}

export function gradeExit(
  paperUsd: number,
  exitUsd: number,
  hasPool: boolean = true,
): ExitGrade {
  if (!hasPool || !Number.isFinite(exitUsd) || exitUsd <= 0) {
    return 'NO_EXIT';
  }
  const haircut = haircutPct(paperUsd, exitUsd);
  if (haircut < 2) {
    return 'HEALTHY';
  }
  if (haircut < 10) {
    return 'CAUTION';
  }
  return 'TRAPPED';
}

export interface ExitLadderStep {
  sizeUsd: number;
  exitUsd: number;
  haircutPct: number;
  grade: ExitGrade;
}

export function buildExitLadder(
  liquidityUsd: number,
  sizes: number[] = [100, 500, 1000, 5000],
  hasPool: boolean = liquidityUsd > 0,
): ExitLadderStep[] {
  return sizes.map((sizeUsd) => {
    const exitUsd = hasPool ? estimateExitUsd(sizeUsd, liquidityUsd) : 0;
    return {
      sizeUsd,
      exitUsd: Number(exitUsd.toFixed(2)),
      haircutPct: hasPool ? haircutPct(sizeUsd, exitUsd) : 100,
      grade: gradeExit(sizeUsd, exitUsd, hasPool),
    };
  });
}
