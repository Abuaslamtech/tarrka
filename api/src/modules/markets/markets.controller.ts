import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ChartResponse,
  MarketsService,
  StockDetailResponse,
  StocksFeedResponse,
} from './markets.service.js';

@Controller('markets')
export class MarketsController {
  constructor(private readonly marketsService: MarketsService) {}

  @Get('stocks')
  getAllStocks(): Promise<StocksFeedResponse> {
    return this.marketsService.getAllStocks();
  }

  @Get('stocks/:symbol')
  getStockDetail(@Param('symbol') symbol: string): Promise<StockDetailResponse> {
    return this.marketsService.getStockDetail(symbol);
  }

  @Get('stocks/:symbol/chart')
  getStockChart(
    @Param('symbol') symbol: string,
    @Query('range') range?: string,
  ): Promise<ChartResponse> {
    const normalizedRange = range === '7D' ? '7D' : '24H';
    return this.marketsService.getStockChart(symbol, normalizedRange);
  }
}
