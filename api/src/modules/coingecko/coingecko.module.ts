import { Global, Module } from '@nestjs/common';
import { CoingeckoService } from './coingecko.service.js';

@Global()
@Module({
  providers: [CoingeckoService],
  exports: [CoingeckoService],
})
export class CoingeckoModule {}
