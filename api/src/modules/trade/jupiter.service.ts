import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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

const DEFAULT_JUPITER_BASE_URL = 'https://lite-api.jup.ag';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const REQUEST_TIMEOUT_MS = 4_000;

@Injectable()
export class JupiterService {
  private readonly baseUrl: string;

  constructor(private readonly configService?: ConfigService) {
    const configured = (this.configService?.get<string>('JUPITER_BASE_URL') ?? '').trim();
    this.baseUrl = (configured || DEFAULT_JUPITER_BASE_URL).replace(/\/+$/, '');
  }

  async getQuote(params: JupiterQuoteParams): Promise<JupiterQuoteRaw> {
    const query = new URLSearchParams({
      inputMint: params.inputMint,
      outputMint: params.outputMint,
      amount: params.amountAtomic,
      slippageBps: String(params.slippageBps ?? 100),
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}/swap/v1/quote?${query.toString()}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new BadGatewayException(`Jupiter quote failed with status ${response.status}`);
      }

      return (await response.json()) as JupiterQuoteRaw;
    } finally {
      clearTimeout(timer);
    }
  }

  async getUsdcValueOfToken(
    mint: string,
    amountAtomic: string,
  ): Promise<{ outUsdc: number; priceImpactPct: number; raw: JupiterQuoteRaw }> {
    if (mint === USDC_MINT) {
      const outUsdc = Number(amountAtomic) / 1e6;
      return {
        outUsdc,
        priceImpactPct: 0,
        raw: {
          inAmount: amountAtomic,
          outAmount: amountAtomic,
          otherAmountThreshold: amountAtomic,
          priceImpactPct: '0',
        },
      };
    }

    const raw = await this.getQuote({
      inputMint: mint,
      outputMint: USDC_MINT,
      amountAtomic,
      slippageBps: 100,
    });
    const outUsdc = Number(raw.outAmount) / 1e6;
    const priceImpactPct = Math.abs(Number(raw.priceImpactPct ?? 0)) * 100;
    return {
      outUsdc: Number.isFinite(outUsdc) ? outUsdc : 0,
      priceImpactPct: Number.isFinite(priceImpactPct) ? priceImpactPct : 0,
      raw,
    };
  }

  async getTokenAmountForUsdc(
    mint: string,
    usdcAmount: number,
  ): Promise<{ outAtomic: string; raw: JupiterQuoteRaw }> {
    const amountAtomic = String(Math.max(1, Math.floor(usdcAmount * 1e6)));
    if (mint === USDC_MINT) {
      return {
        outAtomic: amountAtomic,
        raw: {
          inAmount: amountAtomic,
          outAmount: amountAtomic,
          otherAmountThreshold: amountAtomic,
          priceImpactPct: '0',
        },
      };
    }

    const raw = await this.getQuote({
      inputMint: USDC_MINT,
      outputMint: mint,
      amountAtomic,
      slippageBps: 100,
    });
    return { outAtomic: raw.outAmount, raw };
  }

  async getSolUsdPrice(fallbackUsd = 180): Promise<number> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}/price/v3?ids=${SOL_MINT}`, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) {
        return fallbackUsd;
      }
      const json = (await response.json()) as Record<string, unknown>;
      const direct = (json?.[SOL_MINT] as Record<string, unknown> | undefined)?.usdPrice;
      const legacy = (
        (json?.data as Record<string, unknown> | undefined)?.[SOL_MINT] as
          | Record<string, unknown>
          | undefined
      )?.price;
      const parsed = Number(direct ?? legacy);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackUsd;
    } catch {
      return fallbackUsd;
    } finally {
      clearTimeout(timer);
    }
  }

  async buildSwapTransaction(
    userPublicKey: string,
    rawJupiterQuote: Record<string, unknown>,
  ): Promise<{ serializedTransactionBase64: string; lastValidBlockHeight: number }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}/swap/v1/swap`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        signal: controller.signal,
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
    } finally {
      clearTimeout(timer);
    }
  }
}
