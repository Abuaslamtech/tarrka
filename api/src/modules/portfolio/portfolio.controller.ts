import { Controller, Get, Param, Query } from '@nestjs/common';
import { PortfolioResponse, PortfolioService } from './portfolio.service.js';

@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolioService: PortfolioService) {}

  @Get(':address')
  getPortfolio(
    @Param('address') address: string,
    @Query('mode') mode?: string,
  ): Promise<PortfolioResponse> {
    const resolvedMode = mode === 'demo' ? 'demo' : 'connected';
    return this.portfolioService.getPortfolio(address, resolvedMode);
  }
}
