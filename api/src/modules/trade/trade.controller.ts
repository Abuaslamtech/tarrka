import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  BuildDevnetTestDto,
  BuildSwapDto,
  SubmitDevnetTestDto,
  TradeQuoteDto,
} from './dto/trade.dto.js';
import { TradeQuoteResponse, TradeService } from './trade.service.js';

@Controller('trade')
export class TradeController {
  constructor(private readonly tradeService: TradeService) {}

  @Post('quote')
  getQuote(@Body() dto: TradeQuoteDto): Promise<TradeQuoteResponse> {
    return this.tradeService.getQuote(dto);
  }

  @Post('build-swap')
  buildSwap(
    @Body() dto: BuildSwapDto,
  ): Promise<{ serializedTransactionBase64: string; lastValidBlockHeight: number }> {
    return this.tradeService.buildSwap(dto);
  }

  @Post('build-devnet-test')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  buildDevnetTest(
    @Body() dto: BuildDevnetTestDto,
  ): Promise<{ serializedTransactionBase64: string; memoText: string; sponsorPublicKey: string }> {
    return this.tradeService.buildDevnetTest(dto);
  }

  @Post('submit-devnet-test')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  submitDevnetTest(
    @Body() dto: SubmitDevnetTestDto,
  ): Promise<{ signature: string; explorerUrl: string; memoText: string }> {
    return this.tradeService.submitDevnetTest(dto);
  }
}
