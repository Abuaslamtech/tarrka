import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsPositive, IsString, Max, Min } from 'class-validator';

export class CheckRealityDto {
  @IsString()
  input!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  @Max(1_000_000)
  sizeUsd?: number;
}

export class PositionExitDto {
  @IsString()
  mint!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.000000001)
  amount!: number;
}
