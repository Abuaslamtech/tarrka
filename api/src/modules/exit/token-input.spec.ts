import { describe, expect, it } from 'vitest';
import { parseTokenInput } from './token-input.js';

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const POOL = '5zpyutJu9ee6jFymDGoK7F6S5Kczqtc9FomP3ueKuyA9';

describe('parseTokenInput', () => {
  it('parses a raw base58 mint', () => {
    expect(parseTokenInput(BONK)).toEqual({ kind: 'mint', address: BONK });
  });

  it('parses solana: URI with query params', () => {
    expect(parseTokenInput(`solana:${BONK}?amount=10`)).toEqual({ kind: 'mint', address: BONK });
  });

  it('parses dexscreener pool links', () => {
    expect(parseTokenInput(`https://dexscreener.com/solana/${POOL}?maker=abc`)).toEqual({
      kind: 'pool',
      address: POOL,
    });
  });

  it('parses geckoterminal pool links', () => {
    expect(parseTokenInput(`https://www.geckoterminal.com/solana/pools/${POOL}`)).toEqual({
      kind: 'pool',
      address: POOL,
    });
  });

  it('parses birdeye token links', () => {
    expect(parseTokenInput(`https://birdeye.so/token/${BONK}?chain=solana`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
  });

  it('parses solscan token links', () => {
    expect(parseTokenInput(`https://solscan.io/token/${BONK}`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
  });

  it('parses pump.fun links with and without /coin/', () => {
    expect(parseTokenInput(`https://pump.fun/coin/${BONK}`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
    expect(parseTokenInput(`https://pump.fun/${BONK}`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
  });

  it('parses jup.ag swap links and picks the second token', () => {
    expect(parseTokenInput(`https://jup.ag/swap/SOL-${BONK}`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
    expect(parseTokenInput(`https://jup.ag/swap/USDC-${BONK}?inAmount=100`)).toEqual({
      kind: 'mint',
      address: BONK,
    });
  });

  it('returns unknown for invalid text', () => {
    expect(parseTokenInput('not a token')).toEqual({ kind: 'unknown' });
    expect(parseTokenInput('')).toEqual({ kind: 'unknown' });
  });
});
