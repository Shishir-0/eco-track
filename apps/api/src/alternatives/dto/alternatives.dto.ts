import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdoptionStatus, PlasticCategory } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class AdoptAlternativeDto {
  @ApiProperty()
  @IsUUID()
  alternativeId!: string;

  @ApiPropertyOptional({ enum: AdoptionStatus, default: AdoptionStatus.ADOPTED })
  @IsOptional()
  @IsEnum(AdoptionStatus)
  status?: AdoptionStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class UpdateAdoptionDto {
  @ApiProperty({ enum: AdoptionStatus })
  @IsEnum(AdoptionStatus)
  status!: AdoptionStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class CreateAlternativeDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ enum: PlasticCategory })
  @IsEnum(PlasticCategory)
  targetCategory!: PlasticCategory;

  @ApiProperty()
  @IsString()
  description!: string;

  @ApiProperty()
  @IsString()
  environmentalBenefit!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  estimatedCostRange?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;
}

export class UpdateAlternativeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: PlasticCategory })
  @IsOptional()
  @IsEnum(PlasticCategory)
  targetCategory?: PlasticCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  environmentalBenefit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  estimatedCostRange?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
