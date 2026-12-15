import { IsBooleanString, IsEnum, IsOptional } from 'class-validator';
import { Category, Severity } from '@prisma/client';

export class ListJanitorsQueryDto {
  @IsOptional()
  @IsEnum(Category)
  specialization?: Category;

  /** Filter flag: when true, return only available janitors (active account, no unfinished job). */
  @IsOptional()
  @IsBooleanString()
  available?: string;

  /** Matches the severity of the janitor's current active job */
  @IsOptional()
  @IsEnum(Severity)
  currentJobSeverity?: Severity;
}
