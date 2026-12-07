import {
  calculateSpreadPct,
  classifyBuyStatus,
  classifyLiquidity,
  classifySellStatus,
  getUsMarketSession,
} from './spread-calculator.js';

describe('spread-calculator', () => {
  it('classifies Buy ON_SALE at <= -0.75%, FAIR_PRICE between -0.75% and +1.25%, OVERPRICED at >= +1.25%', () => {
    expect(classifyBuyStatus(-0.75)).toBe('ON_SALE');
    expect(classifyBuyStatus(-2.5)).toBe('ON_SALE');
    expect(classifyBuyStatus(-0.74)).toBe('FAIR_PRICE');
    expect(classifyBuyStatus(0)).toBe('FAIR_PRICE');
    expect(classifyBuyStatus(1.24)).toBe('FAIR_PRICE');
    expect(classifyBuyStatus(1.25)).toBe('OVERPRICED');
    expect(classifyBuyStatus(4.2)).toBe('OVERPRICED');
    expect(classifyBuyStatus(null)).toBe('LIVE_QUOTE');
  });

  it('classifies Sell SELL_PREMIUM at >= +1.00%, FAIR_PRICE between -1.00% and +1.00%, DISCOUNT_WARNING at <= -1.00%', () => {
    expect(classifySellStatus(1.0)).toBe('SELL_PREMIUM');
    expect(classifySellStatus(3.1)).toBe('SELL_PREMIUM');
    expect(classifySellStatus(0.99)).toBe('FAIR_PRICE');
    expect(classifySellStatus(0)).toBe('FAIR_PRICE');
    expect(classifySellStatus(-0.99)).toBe('FAIR_PRICE');
    expect(classifySellStatus(-1.0)).toBe('DISCOUNT_WARNING');
    expect(classifySellStatus(-2.4)).toBe('DISCOUNT_WARNING');
    expect(classifySellStatus(null)).toBe('LIVE_QUOTE');
  });

  it('grades liquidity DEEP >= 500_000, MODERATE 100_000..499_999, THIN < 100_000', () => {
    expect(classifyLiquidity(500_000)).toBe('DEEP');
    expect(classifyLiquidity(1_250_000)).toBe('DEEP');
    expect(classifyLiquidity(499_999)).toBe('MODERATE');
    expect(classifyLiquidity(100_000)).toBe('MODERATE');
    expect(classifyLiquidity(99_999)).toBe('THIN');
    expect(classifyLiquidity(0)).toBe('THIN');
  });

  it('returns null spreadPct safely (never NaN/Infinity) when referencePrice is 0 or missing', () => {
    expect(calculateSpreadPct(100, 0)).toBeNull();
    expect(calculateSpreadPct(100, null)).toBeNull();
    expect(calculateSpreadPct(null, 100)).toBeNull();
    expect(calculateSpreadPct(98, 100)).toBeCloseTo(-2, 6);
    expect(calculateSpreadPct(102.5, 100)).toBeCloseTo(2.5, 6);
  });

  it('detects US Market OPEN (Mon-Fri 09:30-16:00 ET), AFTER_HOURS, and WEEKEND', () => {
    // 2026-12-07 is Monday; EST is UTC-5 in December
    // 10:00 ET = 15:00 UTC -> OPEN
    expect(getUsMarketSession(new Date('2026-12-07T15:00:00.000Z'))).toBe('OPEN');
    // 09:30 ET = 14:30 UTC -> OPEN
    expect(getUsMarketSession(new Date('2026-12-07T14:30:00.000Z'))).toBe('OPEN');
    // 16:00 ET = 21:00 UTC -> AFTER_HOURS
    expect(getUsMarketSession(new Date('2026-12-07T21:00:00.000Z'))).toBe('AFTER_HOURS');
    // 08:00 ET = 13:00 UTC -> AFTER_HOURS
    expect(getUsMarketSession(new Date('2026-12-07T13:00:00.000Z'))).toBe('AFTER_HOURS');
    // 2026-12-06 is Sunday -> WEEKEND
    expect(getUsMarketSession(new Date('2026-12-06T16:00:00.000Z'))).toBe('WEEKEND');
    // 2026-12-05 is Saturday -> WEEKEND
    expect(getUsMarketSession(new Date('2026-12-05T16:00:00.000Z'))).toBe('WEEKEND');
  });
});
