import { describe, expect, it } from 'vitest'
import { quoteAmounts } from './quoteAmounts'

const selection = { side: 'SELL', payAsset: 'SOL', network: 'devnet' } as const
const quote = { ...selection, outAmount: '7820000000', minReceived: '7740700000', outputDecimals: 9 }

describe('trade preview', () => {
  it('converts both amounts in the output asset', () => {
    expect(quoteAmounts(quote, selection)).toEqual({ expected: 7.82, minimum: 7.7407 })
    const usdc = { ...quote, payAsset: 'USDC', outputDecimals: 6 } as const
    expect(quoteAmounts(usdc, usdc)).toEqual({ expected: 7820, minimum: 7740.7 })
  })
  it('rejects missing, mismatched and inconsistent quotes', () => {
    expect(quoteAmounts(undefined, selection)).toBeNull()
    expect(quoteAmounts(quote, { ...selection, payAsset: 'USDC' })).toBeNull()
    expect(quoteAmounts(quote, { ...selection, network: 'mainnet' })).toBeNull()
    expect(quoteAmounts(quote, { ...selection, side: 'BUY' })).toBeNull()
    expect(quoteAmounts({ ...quote, outAmount: '1' }, selection)).toBeNull()
  })
})
