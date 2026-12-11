import { describe, expect, it } from 'vitest';
import { applyGasReserve } from './gasReserve';

describe('applyGasReserve', () => {
  it('leaves requested amount untouched when well below spendable balance', () => {
    expect(applyGasReserve(1.5, 0.5)).toEqual({ amount: 0.5, capped: false });
  });

  it('caps requested amount to keep 0.015 SOL for fees', () => {
    expect(applyGasReserve(1.0, 1.0)).toEqual({ amount: 0.985, capped: true });
  });

  it('returns 0 when balance is at or below reserve', () => {
    expect(applyGasReserve(0.01, 0.01)).toEqual({ amount: 0, capped: true });
    expect(applyGasReserve(0, 0.5)).toEqual({ amount: 0, capped: true });
  });
});
