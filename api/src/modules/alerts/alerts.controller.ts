import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { IsIn, IsNumber, IsOptional, IsString } from 'class-validator';
import { AlertDto, AlertsService } from './alerts.service.js';

export class AuthChallengeDto {
  @IsString()
  walletAddress!: string;
}

export class CreateAlertDto {
  @IsString()
  walletAddress!: string;

  @IsString()
  signatureBase58!: string;

  @IsString()
  nonce!: string;

  @IsString()
  expoPushToken!: string;

  @IsString()
  symbol!: string;

  @IsOptional()
  @IsString()
  mint?: string;

  @IsOptional()
  @IsString()
  tokenSymbol?: string;

  @IsOptional()
  @IsNumber()
  amount?: number;

  @IsIn(['BUY', 'SELL'])
  side!: 'BUY' | 'SELL';

  @IsIn(['SPREAD_PCT', 'TARGET_PRICE', 'EXIT_BELOW_USD', 'EXIT_ABOVE_USD', 'LIQUIDITY_DRAIN_PCT'])
  triggerType!:
    | 'SPREAD_PCT'
    | 'TARGET_PRICE'
    | 'EXIT_BELOW_USD'
    | 'EXIT_ABOVE_USD'
    | 'LIQUIDITY_DRAIN_PCT';

  @IsNumber()
  thresholdValue!: number;
}

export class DeleteAlertDto {
  @IsString()
  walletAddress!: string;

  @IsString()
  nonce!: string;

  @IsString()
  signatureBase58!: string;
}

export class TestPushDto {
  @IsString()
  walletAddress!: string;

  @IsString()
  expoPushToken!: string;

  @IsOptional()
  @IsString()
  symbol?: string;

  @IsOptional()
  @IsString()
  mint?: string;
}

@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post('auth-challenge')
  createAuthChallenge(@Body() dto: AuthChallengeDto): Promise<{ nonce: string; message: string }> {
    return this.alertsService.createAuthChallenge(dto.walletAddress);
  }

  @Post()
  createAlert(@Body() dto: CreateAlertDto): Promise<AlertDto> {
    return this.alertsService.createAlert(dto);
  }

  @Get()
  listAlerts(@Query('walletAddress') walletAddress: string): Promise<{
    alerts: AlertDto[];
    limit: number | null;
    isSeekerVerified: boolean;
  }> {
    return this.alertsService.listAlerts(walletAddress);
  }

  @Delete(':id')
  deleteAlert(
    @Param('id') id: string,
    @Body() dto: DeleteAlertDto,
  ): Promise<{ deleted: boolean }> {
    return this.alertsService.deleteAlert(id, dto.walletAddress, dto.nonce, dto.signatureBase58);
  }

  @Post('test-push')
  sendTestPush(@Body() dto: TestPushDto): Promise<{ delivered: boolean }> {
    return this.alertsService.sendTestPush(dto.walletAddress, dto.expoPushToken, dto.symbol, dto.mint);
  }
}
