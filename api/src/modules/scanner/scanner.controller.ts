import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { ScanIdentifyResponse, ScannerService } from './scanner.service.js';

export class ScanIdentifyDto {
  @IsOptional()
  @IsString()
  barcode?: string;

  @IsOptional()
  @IsString()
  qrText?: string;

  @IsOptional()
  @IsString()
  imageBase64?: string;

  @IsOptional()
  @IsString()
  sampleBrand?: string;
}

@Controller('scanner')
export class ScannerController {
  constructor(private readonly scannerService: ScannerService) {}

  @Post('identify')
  @HttpCode(HttpStatus.OK)
  identify(@Body() dto: ScanIdentifyDto): Promise<ScanIdentifyResponse> {
    return this.scannerService.identify(dto);
  }

  @Get('brands')
  getSupportedBrands(): Array<{ brand: string; tier: 'DIRECT' | 'ETF_PROXY'; symbol: string }> {
    return this.scannerService.getSupportedBrands();
  }
}
