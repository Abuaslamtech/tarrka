import { Module } from '@nestjs/common';
import { CoingeckoModule } from '../coingecko/coingecko.module.js';
import { MarketsModule } from '../markets/markets.module.js';
import { PortfolioModule } from '../portfolio/portfolio.module.js';
import { AlertsController } from './alerts.controller.js';
import { AlertsService } from './alerts.service.js';
import { WalletAuthService } from './wallet-auth.service.js';

@Module({
  imports: [CoingeckoModule, MarketsModule, PortfolioModule],
  controllers: [AlertsController],
  providers: [WalletAuthService, AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
