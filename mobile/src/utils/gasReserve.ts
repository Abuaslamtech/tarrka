export const DEFAULT_SOL_GAS_RESERVE = 0.015;
export const LOW_SOL_FEE_THRESHOLD = 0.005;

export function applyGasReserve(
  solBalance: number,
  requested: number,
  reserve: number = DEFAULT_SOL_GAS_RESERVE,
): { amount: number; capped: boolean } {
  if (!Number.isFinite(requested) || requested <= 0) {
    return { amount: 0, capped: false };
  }
  if (!Number.isFinite(solBalance) || solBalance <= 0) {
    return { amount: 0, capped: true };
  }

  const maxSpendable = Math.max(0, Number((solBalance - reserve).toFixed(6)));
  if (requested <= maxSpendable) {
    return { amount: Number(requested.toFixed(6)), capped: false };
  }

  return { amount: maxSpendable, capped: true };
}
