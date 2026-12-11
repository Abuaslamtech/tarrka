import { IsIn, IsInt, IsNumber, IsObject, IsOptional, IsPositive, IsString, Max, Min } from 'class-validator';

export class TradeQuoteDto {
  @IsString()
  symbol!: string;

  @IsOptional()
  @IsString()
  mint?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(12)
  decimals?: number;

  @IsIn(['BUY', 'SELL'])
  side!: 'BUY' | 'SELL';

  @IsNumber()
  @IsPositive()
  amount!: number;

  @IsIn(['USDC', 'SOL'])
  payAsset!: 'USDC' | 'SOL';

  @IsIn(['devnet', 'mainnet'])
  network!: 'devnet' | 'mainnet';

  @IsOptional()
  @IsString()
  issuerId?: string;
}

export class BuildSwapDto {
  @IsString()
  userPublicKey!: string;

  @IsObject()
  rawJupiterQuote!: Record<string, unknown>;
}

export class BuildDevnetTestDto {
  @IsString()
  userPublicKey!: string;

  @IsString()
  symbol!: string;

  @IsIn(['BUY', 'SELL'])
  side!: 'BUY' | 'SELL';

  @IsNumber()
  @IsPositive()
  amount!: number;

  @IsIn(['USDC', 'SOL'])
  payAsset!: 'USDC' | 'SOL';

  @IsOptional()
  @IsNumber()
  spreadPct?: number | null;
}

export class SubmitDevnetTestDto {
  @IsString()
  signedTransactionBase64!: string;

  @IsString()
  userPublicKey!: string;
}
