import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { CoingeckoService } from '../coingecko/coingecko.service.js';
import { PoolDetailItem, TokenInfoItem, TokenMarketItem } from '../coingecko/coingecko.types.js';
import { COINGECKO_ATTRIBUTION, CoinGeckoAttribution } from '../markets/markets.service.js';
import { JupiterQuoteRaw, JupiterService } from '../trade/jupiter.service.js';
import {
  buildExitLadder,
  DEEP_ASSETS,
  estimateExitUsd,
  ExitGrade,
  ExitLadderStep,
  gradeExit,
  haircutPct,
  isDeepAsset,
} from './exit-math.js';
import { parseTokenInput } from './token-input.js';

export interface RealityCheckResponse {
  sampleData: boolean;
  checkedAt: string;
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  imageUrl?: string;
  priceUsd: number;
  liquidityUsd: number;
  poolAddress: string | null;
  dex: string | null;
  poolAgeHours: number | null;
  grade: ExitGrade;
  headline: {
    putInUsd: number;
    getBackUsd: number;
    haircutPct: number;
    source: 'jupiter' | 'estimate';
  };
  ladder: ExitLadderStep[];
  warnings: string[];
  token: TokenInfoItem;
  attribution: CoinGeckoAttribution;
}

export interface PositionExitResponse {
  quotedAt: string;
  mint: string;
  symbol: string;
  decimals: number;
  amount: number;
  paperValueUsd: number;
  trueExitUsd: number;
  haircutPct: number;
  grade: ExitGrade;
  source: 'jupiter' | 'estimate';
  liquidityUsd: number;
  rawJupiterQuote?: JupiterQuoteRaw;
}

@Injectable()
export class ExitService {
  private readonly logger = new Logger(ExitService.name);

  constructor(
    private readonly coingecko: CoingeckoService,
    private readonly jupiter: JupiterService,
  ) {}

  async checkReality(rawInput: string, sizeUsd: number = 100): Promise<RealityCheckResponse> {
    const parsed = parseTokenInput(rawInput);
    if (parsed.kind === 'unknown' || !parsed.address) {
      throw new BadRequestException(
        'Enter a valid Solana token address, DexScreener, Birdeye, Jupiter, Pump.fun, or Solscan link.',
      );
    }

    let mint = parsed.address;
    let poolDetail: PoolDetailItem | null = null;

    if (parsed.kind === 'pool') {
      try {
        const poolRes = await this.coingecko.getPool(parsed.address);
        poolDetail = poolRes.data;
        if (poolDetail.baseTokenMint) {
          mint =
            DEEP_ASSETS.has(poolDetail.baseTokenMint) &&
            poolDetail.quoteTokenMint &&
            !DEEP_ASSETS.has(poolDetail.quoteTokenMint)
              ? poolDetail.quoteTokenMint
              : poolDetail.baseTokenMint;
        }
      } catch (err) {
        this.logger.warn(`Pool lookup failed for ${parsed.address}: ${String(err)}`);
        throw new BadRequestException('Could not resolve that Solana pool on CoinGecko.');
      }
    }

    const [infoResult, multiResult] = await Promise.all([
      this.safeGetTokenInfo(mint),
      this.safeGetTokenMarket(mint),
    ]);

    const marketItem = multiResult;
    const tokenInfo: TokenInfoItem = infoResult ?? {
      mint,
      symbol: marketItem?.symbol || `${mint.slice(0, 4)}…${mint.slice(-4)}`,
      name: marketItem?.name || 'Unknown Token',
      decimals: marketItem?.decimals ?? 6,
      imageUrl: marketItem?.imageUrl,
      mintAuthority: null,
      freezeAuthority: null,
      top10HolderPct: null,
      holderCount: null,
      gtScore: null,
    };

    if (!marketItem && !infoResult) {
      throw new BadRequestException('Token not found on Solana DEX pools.');
    }

    const topPoolAddress = poolDetail?.address ?? marketItem?.topPool?.address ?? null;
    if (!poolDetail && topPoolAddress) {
      poolDetail = await this.safeGetPool(topPoolAddress);
    }

    const liquidityUsd =
      poolDetail?.liquidityUsd ??
      marketItem?.topPool?.liquidityUsd ??
      marketItem?.totalLiquidityUsd ??
      0;
    const hasPool = Boolean(topPoolAddress) && liquidityUsd > 0;
    const priceUsd = marketItem?.priceUsd ?? 0;
    const createdAt = poolDetail?.createdAt ?? marketItem?.topPool?.createdAt ?? null;
    const poolAgeHours = createdAt
      ? Math.max(0, Number(((Date.now() - Date.parse(createdAt)) / 3_600_000).toFixed(1)))
      : null;

    const putInUsd = Number.isFinite(sizeUsd) && sizeUsd > 0 ? sizeUsd : 100;
    let getBackUsd = 0;
    let source: 'jupiter' | 'estimate' = 'estimate';

    if (isDeepAsset(mint)) {
      getBackUsd = Number(estimateExitUsd(putInUsd, liquidityUsd).toFixed(2));
    } else {
      try {
        const bought = await this.jupiter.getTokenAmountForUsdc(mint, putInUsd);
        if (Number(bought.outAtomic) > 0) {
          const sold = await this.jupiter.getUsdcValueOfToken(mint, bought.outAtomic);
          getBackUsd = Number(sold.outUsdc.toFixed(2));
          source = 'jupiter';
        }
      } catch {
        getBackUsd = Number(estimateExitUsd(putInUsd, liquidityUsd).toFixed(2));
        source = 'estimate';
      }
      if (source === 'estimate' && !hasPool) {
        getBackUsd = 0;
      }
    }

    const effectiveHasPool = hasPool || getBackUsd > 0;
    const grade = gradeExit(putInUsd, getBackUsd, effectiveHasPool);
    const headlineHaircut = haircutPct(putInUsd, getBackUsd);
    const ladder = buildExitLadder(liquidityUsd, [100, 500, 1000, 5000], effectiveHasPool);

    const warnings = this.buildWarnings({
      info: tokenInfo,
      liquidityUsd,
      poolAgeHours,
      poolDetail,
    });

    return {
      sampleData: this.coingecko.mockMode,
      checkedAt: new Date().toISOString(),
      mint,
      symbol: marketItem?.symbol || tokenInfo.symbol,
      name: marketItem?.name || tokenInfo.name,
      decimals: marketItem?.decimals ?? tokenInfo.decimals ?? 6,
      imageUrl: marketItem?.imageUrl ?? tokenInfo.imageUrl,
      priceUsd,
      liquidityUsd: Number(liquidityUsd.toFixed(2)),
      poolAddress: topPoolAddress,
      dex: poolDetail?.dex ?? marketItem?.topPool?.dex ?? null,
      poolAgeHours,
      grade,
      headline: {
        putInUsd,
        getBackUsd,
        haircutPct: headlineHaircut,
        source,
      },
      ladder,
      warnings,
      token: tokenInfo,
      attribution: COINGECKO_ATTRIBUTION,
    };
  }

  async getPositionExit(mintRaw: string, amount: number): Promise<PositionExitResponse> {
    const mint = mintRaw.trim();
    if (!mint || !Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Valid mint and positive amount are required');
    }

    const marketItem = await this.safeGetTokenMarket(mint);
    const decimals = marketItem?.decimals ?? 6;
    const symbol = marketItem?.symbol || `${mint.slice(0, 4)}…${mint.slice(-4)}`;
    const priceUsd = marketItem?.priceUsd ?? 0;
    const liquidityUsd = marketItem?.topPool?.liquidityUsd ?? marketItem?.totalLiquidityUsd ?? 0;
    const paperValueUsd = Number((amount * priceUsd).toFixed(2));

    if (isDeepAsset(mint)) {
      return {
        quotedAt: new Date().toISOString(),
        mint,
        symbol,
        decimals,
        amount,
        paperValueUsd,
        trueExitUsd: paperValueUsd,
        haircutPct: 0,
        grade: 'HEALTHY',
        source: 'estimate',
        liquidityUsd,
      };
    }

    const amountAtomic = String(Math.max(1, Math.floor(amount * 10 ** decimals)));
    let trueExitUsd = 0;
    let source: 'jupiter' | 'estimate' = 'estimate';
    let rawJupiterQuote: JupiterQuoteRaw | undefined;

    try {
      const quoted = await this.jupiter.getUsdcValueOfToken(mint, amountAtomic);
      if (quoted.outUsdc > 0) {
        trueExitUsd = Number(quoted.outUsdc.toFixed(2));
        source = 'jupiter';
        rawJupiterQuote = quoted.raw;
      }
    } catch {
      trueExitUsd = Number(estimateExitUsd(paperValueUsd, liquidityUsd).toFixed(2));
      source = 'estimate';
    }

    const hasPool = liquidityUsd > 0 || trueExitUsd > 0;
    const effectivePaper = paperValueUsd > 0 ? paperValueUsd : trueExitUsd;

    return {
      quotedAt: new Date().toISOString(),
      mint,
      symbol,
      decimals,
      amount,
      paperValueUsd,
      trueExitUsd,
      haircutPct: haircutPct(effectivePaper, trueExitUsd),
      grade: gradeExit(effectivePaper, trueExitUsd, hasPool),
      source,
      liquidityUsd: Number(liquidityUsd.toFixed(2)),
      rawJupiterQuote,
    };
  }

  private buildWarnings(params: {
    info: TokenInfoItem;
    liquidityUsd: number;
    poolAgeHours: number | null;
    poolDetail: PoolDetailItem | null;
  }): string[] {
    const warnings: string[] = [];
    const { info, liquidityUsd, poolAgeHours, poolDetail } = params;

    if (info.mintAuthority) {
      warnings.push('Creator can still mint new tokens');
    }
    if (info.freezeAuthority) {
      warnings.push('Creator can freeze your tokens');
    }
    if (info.top10HolderPct !== null && info.top10HolderPct > 50) {
      warnings.push(`Top 10 wallets hold ${info.top10HolderPct.toFixed(1)}%`);
    }
    if (poolAgeHours !== null && poolAgeHours < 24) {
      warnings.push(`Pool is only ${Math.max(0.1, poolAgeHours).toFixed(1)}h old`);
    }
    if (liquidityUsd < 50_000) {
      const formatted = Math.round(liquidityUsd).toLocaleString('en-US');
      warnings.push(`Only $${formatted} in the pool`);
    }
    if (
      poolDetail &&
      poolDetail.sells1h > 0 &&
      poolDetail.sells1h > 1.5 * poolDetail.buys1h
    ) {
      warnings.push('More sellers than buyers in the last hour');
    }

    return warnings;
  }

  private async safeGetTokenInfo(mint: string): Promise<TokenInfoItem | null> {
    try {
      const res = await this.coingecko.getTokenInfo(mint);
      return res.data;
    } catch {
      return null;
    }
  }

  private async safeGetTokenMarket(mint: string): Promise<TokenMarketItem | null> {
    try {
      const res = await this.coingecko.getTokensMulti([mint]);
      return res.data[0] ?? null;
    } catch {
      return null;
    }
  }

  private async safeGetPool(address: string): Promise<PoolDetailItem | null> {
    try {
      const res = await this.coingecko.getPool(address);
      return res.data;
    } catch {
      return null;
    }
  }
}
