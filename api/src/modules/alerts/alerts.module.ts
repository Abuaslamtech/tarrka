import { Module } from '@nestjs/common';
import { MarketsModule } from '../markets/markets.module.js';
import { PortfolioModule } from '../portfolio/portfolio.module.js';
import { AlertsController } from './alerts.controller.js';
import { AlertsService } from './alerts.service.js';
import { WalletAuthService } from './wallet-auth.service.js';

@Module({
  imports: [MarketsModule, PortfolioModule],
  controllers: [AlertsController],
  providers: [WalletAuthService, AlertsService],
  exports: [AlertsService],
})
export class AlertsModule {}
