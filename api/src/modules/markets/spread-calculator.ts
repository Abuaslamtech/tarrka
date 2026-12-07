export type BuyFairPriceStatus = 'ON_SALE' | 'FAIR_PRICE' | 'OVERPRICED' | 'LIVE_QUOTE';
export type SellFairPriceStatus = 'SELL_PREMIUM' | 'FAIR_PRICE' | 'DISCOUNT_WARNING' | 'LIVE_QUOTE';
export type LiquidityGrade = 'DEEP' | 'MODERATE' | 'THIN';
export type UsMarketSession = 'OPEN' | 'AFTER_HOURS' | 'WEEKEND';

export function calculateSpreadPct(
  onchainSolanaPrice: number | null | undefined,
  referenceStockPrice: number | null | undefined,
): number | null {
  if (
    onchainSolanaPrice === null ||
    onchainSolanaPrice === undefined ||
    referenceStockPrice === null ||
    referenceStockPrice === undefined ||
    !Number.isFinite(onchainSolanaPrice) ||
    !Number.isFinite(referenceStockPrice) ||
    referenceStockPrice <= 0
  ) {
    return null;
  }

  const spread = ((onchainSolanaPrice - referenceStockPrice) / referenceStockPrice) * 100;
  return Number.isFinite(spread) ? Number(spread.toFixed(4)) : null;
}

export function classifyBuyStatus(spreadPct: number | null): BuyFairPriceStatus {
  if (spreadPct === null || !Number.isFinite(spreadPct)) {
    return 'LIVE_QUOTE';
  }
  if (spreadPct <= -0.75) {
    return 'ON_SALE';
  }
  if (spreadPct >= 1.25) {
    return 'OVERPRICED';
  }
  return 'FAIR_PRICE';
}

export function classifySellStatus(spreadPct: number | null): SellFairPriceStatus {
  if (spreadPct === null || !Number.isFinite(spreadPct)) {
    return 'LIVE_QUOTE';
  }
  if (spreadPct >= 1.0) {
    return 'SELL_PREMIUM';
  }
  if (spreadPct <= -1.0) {
    return 'DISCOUNT_WARNING';
  }
  return 'FAIR_PRICE';
}

export function classifyLiquidity(liquidityUsd: number): LiquidityGrade {
  if (!Number.isFinite(liquidityUsd) || liquidityUsd < 100_000) {
    return 'THIN';
  }
  if (liquidityUsd < 500_000) {
    return 'MODERATE';
  }
  return 'DEEP';
}

export function getUsMarketSession(now: Date = new Date()): UsMarketSession {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  if (weekday === 'Sat' || weekday === 'Sun') {
    return 'WEEKEND';
  }

  const totalMinutes = hour * 60 + minute;
  const openMinutes = 9 * 60 + 30; // 09:30 ET
  const closeMinutes = 16 * 60; // 16:00 ET

  if (totalMinutes >= openMinutes && totalMinutes < closeMinutes) {
    return 'OPEN';
  }

  return 'AFTER_HOURS';
}
