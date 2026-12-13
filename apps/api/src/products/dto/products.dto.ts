import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlasticCategory } from '@prisma/client';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'PET Water Bottle (500ml)' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ enum: PlasticCategory })
  @IsEnum(PlasticCategory)
  category!: PlasticCategory;

  @ApiProperty({ example: 18.5 })
  @IsNumber()
  @Min(0.1)
  estimatedWeightGrams!: number;

  @ApiPropertyOptional({ default: 'bottle' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  description!: string;
}

export class UpdateProductDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: PlasticCategory })
  @IsOptional()
  @IsEnum(PlasticCategory)
  category?: PlasticCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0.1)
  estimatedWeightGrams?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Reason for weight update if changed' })
  @IsOptional()
  @IsString()
  weightChangeReason?: string;
}
