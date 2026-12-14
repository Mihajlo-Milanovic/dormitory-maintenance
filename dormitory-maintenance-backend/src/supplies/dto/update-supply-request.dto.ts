import { IsEnum, IsISO8601, IsOptional, IsString } from 'class-validator';
import { SupplyStatus } from '@prisma/client';

export class UpdateSupplyRequestDto {
  @IsOptional()
  @IsEnum(SupplyStatus)
  status?: SupplyStatus;

  @IsOptional()
  @IsISO8601()
  arrivalAt?: string;

  @IsOptional()
  @IsString()
  comment?: string;
}
