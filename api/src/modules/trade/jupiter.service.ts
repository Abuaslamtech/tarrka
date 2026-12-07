import { BadGatewayException, Injectable } from '@nestjs/common';

export interface JupiterQuoteParams {
  inputMint: string;
  outputMint: string;
  amountAtomic: string;
  slippageBps?: number;
}

export interface JupiterQuoteRaw {
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  priceImpactPct: string;
  [key: string]: unknown;
}

const JUPITER_QUOTE_URL = 'https://quote-api.jup.ag/v6/quote';
const JUPITER_SWAP_URL = 'https://quote-api.jup.ag/v6/swap';

@Injectable()
export class JupiterService {
  async getQuote(params: JupiterQuoteParams): Promise<JupiterQuoteRaw> {
    const query = new URLSearchParams({
      inputMint: params.inputMint,
      outputMint: params.outputMint,
      amount: params.amountAtomic,
      slippageBps: String(params.slippageBps ?? 100),
    });

    const response = await fetch(`${JUPITER_QUOTE_URL}?${query.toString()}`, {
      headers: { accept: 'application/json' },
    });

    if (!response.ok) {
      throw new BadGatewayException(`Jupiter quote failed with status ${response.status}`);
    }

    return (await response.json()) as JupiterQuoteRaw;
  }

  async buildSwapTransaction(
    userPublicKey: string,
    rawJupiterQuote: Record<string, unknown>,
  ): Promise<{ serializedTransactionBase64: string; lastValidBlockHeight: number }> {
    const response = await fetch(JUPITER_SWAP_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        quoteResponse: rawJupiterQuote,
        userPublicKey,
        wrapAndUnwrapSol: true,
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: 'auto',
      }),
    });

    if (!response.ok) {
      throw new BadGatewayException(`Jupiter swap build failed with status ${response.status}`);
    }

    const data = (await response.json()) as {
      swapTransaction?: string;
      lastValidBlockHeight?: number;
    };

    if (!data.swapTransaction) {
      throw new BadGatewayException('Jupiter swap response missing swapTransaction');
    }

    return {
      serializedTransactionBase64: data.swapTransaction,
      lastValidBlockHeight: Number(data.lastValidBlockHeight ?? 0),
    };
  }
}
