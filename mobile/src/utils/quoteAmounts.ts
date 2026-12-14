import type { TradeQuoteResponse } from '@/types/api'

type Selection = Pick<TradeQuoteResponse, 'side' | 'network' | 'payAsset'>

export function quoteAmounts(
  quote: (Selection & Pick<TradeQuoteResponse, 'outputDecimals' | 'outAmount' | 'minReceived'>) | undefined,
  selection: Selection,
) {
  if (
    !quote ||
    quote.side !== selection.side ||
    quote.network !== selection.network ||
    quote.payAsset !== selection.payAsset ||
    !Number.isInteger(quote.outputDecimals) ||
    quote.outputDecimals < 0 ||
    quote.outputDecimals > 18
  )
    return null

  const scale = 10 ** quote.outputDecimals
  const expected = Number(quote.outAmount) / scale
  const minimum = Number(quote.minReceived) / scale
  if (!Number.isFinite(expected) || !(minimum > 0 && minimum <= expected)) return null
  return { expected, minimum }
}
