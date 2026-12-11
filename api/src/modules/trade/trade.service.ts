import { BadRequestException, Injectable } from '@nestjs/common';
import { MarketsService } from '../markets/markets.service.js';
import {
  BuyFairPriceStatus,
  SellFairPriceStatus,
} from '../markets/spread-calculator.js';
import { DevnetRelayerService } from './devnet-relayer.service.js';
import {
  BuildDevnetTestDto,
  BuildSwapDto,
  SubmitDevnetTestDto,
  TradeQuoteDto,
} from './dto/trade.dto.js';
import { JupiterQuoteRaw, JupiterService } from './jupiter.service.js';

const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const SOL_FALLBACK_USD = 180;
const SOL_PRICE_TTL_MS = 60_000;

export interface TradeQuoteResponse {
  symbol: string;
  tokenSymbol: string;
  side: 'BUY' | 'SELL';
  network: 'devnet' | 'mainnet';
  payAsset: 'USDC' | 'SOL';
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  spreadPct: number | null;
  fairPriceStatus: BuyFairPriceStatus | SellFairPriceStatus;
  minReceived: string;
  rawJupiterQuote?: JupiterQuoteRaw;
}

@Injectable()
export class TradeService {
  private cachedSolPrice: { priceUsd: number; expiresAt: number } | null = null;

  constructor(
    private readonly marketsService: MarketsService,
    private readonly jupiterService: JupiterService,
    private readonly devnetRelayer: DevnetRelayerService,
  ) {}

  async getQuote(dto: TradeQuoteDto): Promise<TradeQuoteResponse> {
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('Trade amount must be greater than zero');
    }

    const detail = await this.marketsService.getStockDetail(dto.symbol);
    const issuer =
      (dto.issuerId ? detail.issuers.find((item) => item.issuerId === dto.issuerId) : undefined) ??
      detail.recommendedIssuer ??
      detail.issuers[0];

    if (!issuer) {
      throw new BadRequestException(`No issuer available for ${dto.symbol}`);
    }

    const fairPriceStatus = dto.side === 'BUY' ? detail.buyStatus : detail.sellStatus;
    const payMint = dto.payAsset === 'USDC' ? USDC_MINT : SOL_MINT;
    const payDecimals = dto.payAsset === 'USDC' ? 6 : 9;

    const inputMint = dto.side === 'BUY' ? payMint : issuer.solanaMint;
    const outputMint = dto.side === 'BUY' ? issuer.solanaMint : payMint;
    const inputDecimals = dto.side === 'BUY' ? payDecimals : issuer.decimals;
    const outputDecimals = dto.side === 'BUY' ? issuer.decimals : payDecimals;

    const amountAtomic = String(Math.max(1, Math.floor(dto.amount * 10 ** inputDecimals)));

    if (dto.network === 'devnet') {
      const stockPriceUsd = issuer.onchainPriceUsd ?? detail.onchainPriceUsd ?? 100;
      const payAssetUsd = dto.payAsset === 'USDC' ? 1 : await this.getSolUsdPrice();

      const outHuman =
        dto.side === 'BUY'
          ? (dto.amount * payAssetUsd) / stockPriceUsd
          : (dto.amount * stockPriceUsd) / payAssetUsd;
      const outAtomic = Math.max(1, Math.floor(outHuman * 10 ** outputDecimals));
      const minReceived = Math.max(1, Math.floor(outAtomic * 0.99));

      return {
        symbol: detail.symbol,
        tokenSymbol: issuer.tokenSymbol,
        side: dto.side,
        network: 'devnet',
        payAsset: dto.payAsset,
        inAmount: amountAtomic,
        outAmount: String(outAtomic),
        priceImpactPct: '0.05',
        spreadPct: issuer.spreadPct ?? detail.spreadPct,
        fairPriceStatus,
        minReceived: String(minReceived),
      };
    }

    const rawQuote = await this.jupiterService.getQuote({
      inputMint,
      outputMint,
      amountAtomic,
      slippageBps: 100,
    });

    return {
      symbol: detail.symbol,
      tokenSymbol: issuer.tokenSymbol,
      side: dto.side,
      network: 'mainnet',
      payAsset: dto.payAsset,
      inAmount: rawQuote.inAmount,
      outAmount: rawQuote.outAmount,
      priceImpactPct: rawQuote.priceImpactPct,
      spreadPct: issuer.spreadPct ?? detail.spreadPct,
      fairPriceStatus,
      minReceived: rawQuote.otherAmountThreshold,
      rawJupiterQuote: rawQuote,
    };
  }

  async buildSwap(dto: BuildSwapDto): Promise<{
    serializedTransactionBase64: string;
    lastValidBlockHeight: number;
  }> {
    return this.jupiterService.buildSwapTransaction(dto.userPublicKey, dto.rawJupiterQuote);
  }

  async buildDevnetTest(dto: BuildDevnetTestDto): Promise<{
    serializedTransactionBase64: string;
    memoText: string;
    sponsorPublicKey: string;
  }> {
    return this.devnetRelayer.buildDevnetMemoTransaction({
      userPublicKey: dto.userPublicKey,
      symbol: dto.symbol,
      side: dto.side,
      amount: dto.amount,
      payAsset: dto.payAsset,
      spreadPct: dto.spreadPct,
    });
  }

  async submitDevnetTest(dto: SubmitDevnetTestDto): Promise<{
    signature: string;
    explorerUrl: string;
    memoText: string;
  }> {
    return this.devnetRelayer.submitDevnetMemoTransaction(
      dto.signedTransactionBase64,
      dto.userPublicKey,
    );
  }

  private async getSolUsdPrice(): Promise<number> {
    if (this.cachedSolPrice && Date.now() < this.cachedSolPrice.expiresAt) {
      return this.cachedSolPrice.priceUsd;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(
        'https://api.jup.ag/price/v2?ids=So11111111111111111111111111111111111111112',
        { signal: controller.signal, headers: { accept: 'application/json' } },
      );
      clearTimeout(timer);

      if (res.ok) {
        const json = (await res.json()) as {
          data?: Record<string, { price?: string | number }>;
        };
        const parsed = Number(json.data?.[SOL_MINT]?.price);
        if (Number.isFinite(parsed) && parsed > 0) {
          this.cachedSolPrice = { priceUsd: parsed, expiresAt: Date.now() + SOL_PRICE_TTL_MS };
          return parsed;
        }
      }
    } catch {
      // Fall back to static SOL price when offline or rate-limited
    }

    return SOL_FALLBACK_USD;
  }
}
