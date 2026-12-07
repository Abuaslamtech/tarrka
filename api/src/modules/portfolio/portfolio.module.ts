import { Module } from '@nestjs/common';
import { PortfolioController } from './portfolio.controller.js';
import { PortfolioService } from './portfolio.service.js';
import { SeekerSgtService } from './seeker-sgt.service.js';

@Module({
  controllers: [PortfolioController],
  providers: [SeekerSgtService, PortfolioService],
  exports: [SeekerSgtService, PortfolioService],
})
export class PortfolioModule {}
