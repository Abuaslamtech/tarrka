import { Controller, Get, Query } from '@nestjs/common';
import { CheckRealityDto, PositionExitDto } from './dto/exit.dto.js';
import { ExitService, PositionExitResponse, RealityCheckResponse } from './exit.service.js';

@Controller('exit')
export class ExitController {
  constructor(private readonly exitService: ExitService) {}

  @Get('check')
  checkReality(@Query() query: CheckRealityDto): Promise<RealityCheckResponse> {
    return this.exitService.checkReality(query.input, query.sizeUsd ?? 100);
  }

  @Get('position')
  getPositionExit(@Query() query: PositionExitDto): Promise<PositionExitResponse> {
    return this.exitService.getPositionExit(query.mint, query.amount);
  }
}
