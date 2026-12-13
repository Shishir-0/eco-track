import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PeriodType } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  avatarUrl?: string;
}

export class CompleteOnboardingDto {
  @ApiProperty()
  @IsUUID()
  institutionId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ enum: PeriodType, default: PeriodType.WEEKLY })
  @IsOptional()
  @IsEnum(PeriodType)
  goalPeriod?: PeriodType;

  @ApiPropertyOptional({ example: 350, description: 'Target plastic weight in grams for the period' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  targetWeightGrams?: number;

  @ApiPropertyOptional({ example: 500, description: 'Estimated baseline plastic weight in grams per week' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  baselineWeeklyGrams?: number;
}
