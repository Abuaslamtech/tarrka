import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AlertsModule } from './modules/alerts/alerts.module.js';
import { CoingeckoModule } from './modules/coingecko/coingecko.module.js';
import { MarketsModule } from './modules/markets/markets.module.js';
import { PortfolioModule } from './modules/portfolio/portfolio.module.js';
import { ScannerModule } from './modules/scanner/scanner.module.js';
import { TradeModule } from './modules/trade/trade.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
    ScheduleModule.forRoot(),
    PrismaModule,
    CoingeckoModule,
    MarketsModule,
    TradeModule,
    ScannerModule,
    PortfolioModule,
    AlertsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
