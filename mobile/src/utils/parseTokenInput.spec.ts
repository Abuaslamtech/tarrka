import { describe, expect, it } from 'vitest';
import { parseTokenInput } from './parseTokenInput';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const POOL = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9';

describe('parseTokenInput (mobile)', () => {
  it('handles raw addresses, solana URIs, and DEX links', () => {
    expect(parseTokenInput(BONK)).toEqual({ kind: 'mint', address: BONK });
    expect(parseTokenInput(`solana:${BONK}`)).toEqual({ kind: 'mint', address: BONK });
    expect(parseTokenInput(`https://dexscreener.com/solana/${POOL}`)).toEqual({
      kind: 'pool',
      address: POOL,
    });
    expect(parseTokenInput(`https://jup.ag/swap/USDC-${BONK}`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
    expect(parseTokenInput('invalid')).toEqual({ kind: 'unknown' });
  });
});
