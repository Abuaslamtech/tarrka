import { Module } from '@nestjs/common';
import { CoingeckoModule } from '../coingecko/coingecko.module.js';
import { MarketsModule } from '../markets/markets.module.js';
import { DevnetRelayerService } from './devnet-relayer.service.js';
import { JupiterService } from './jupiter.service.js';
import { TradeController } from './trade.controller.js';
import { TradeService } from './trade.service.js';

@Module({
  imports: [MarketsModule, CoingeckoModule],
  controllers: [TradeController],
  providers: [JupiterService, DevnetRelayerService, TradeService],
  exports: [TradeService],
})
export class TradeModule {}
