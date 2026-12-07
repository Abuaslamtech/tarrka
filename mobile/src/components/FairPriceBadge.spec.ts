import { describe, expect, it, vi } from 'vitest';
import { getFairPriceBadgeMeta } from './FairPriceBadge';

vi.mock('react-native', () => ({
  Text: 'Text',
  View: 'View',
}));

describe('FairPriceBadge', () => {
  it('renders "ON SALE" with emerald token for Buy discount and "SELL PREMIUM" for Sell premium', () => {
    const buySale = getFairPriceBadgeMeta('ON_SALE', -1.85);
    expect(buySale.label).toBe('ON SALE');
    expect(buySale.spreadText).toBe('-1.85%');
    expect(buySale.tone).toBe('emerald');

    const sellPremium = getFairPriceBadgeMeta('SELL_PREMIUM', 2.4);
    expect(sellPremium.label).toBe('SELL PREMIUM');
    expect(sellPremium.spreadText).toBe('+2.40%');
    expect(sellPremium.tone).toBe('emerald');
  });

  it('renders "LIVE QUOTE" gracefully without NaN when spreadPct is null', () => {
    const liveQuote = getFairPriceBadgeMeta('LIVE_QUOTE', null);
    expect(liveQuote.label).toBe('LIVE QUOTE');
    expect(liveQuote.spreadText).toBe('—');
    expect(liveQuote.spreadText).not.toContain('NaN');
  });
});
