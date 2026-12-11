import { Module } from '@nestjs/common';
import { CoingeckoModule } from '../coingecko/coingecko.module.js';
import { JupiterService } from '../trade/jupiter.service.js';
import { ExitController } from './exit.controller.js';
import { ExitService } from './exit.service.js';

@Module({
  imports: [CoingeckoModule],
  controllers: [ExitController],
  providers: [ExitService, JupiterService],
  exports: [ExitService],
})
export class ExitModule {}
