import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlasticCategory, WasteReportStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class CreateWasteReportDto {
  @ApiProperty({ enum: PlasticCategory })
  @IsEnum(PlasticCategory)
  category!: PlasticCategory;

  @ApiProperty({ example: 'Overflowing PET bottle bin near Library North Gate' })
  @IsString()
  @MinLength(5)
  @MaxLength(600)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  photoUrl?: string;

  @ApiProperty({ example: 12.9716 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @ApiProperty({ example: 77.5946 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @ApiPropertyOptional({ example: 'Library North Gate, Main Campus' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  addressText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  reportedAt?: string;
}

export class UpdateWasteReportStatusDto {
  @ApiProperty({ enum: WasteReportStatus })
  @IsEnum(WasteReportStatus)
  status!: WasteReportStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  resolutionPhotoUrl?: string;
}

export class WasteReportQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: WasteReportStatus })
  @IsOptional()
  @IsEnum(WasteReportStatus)
  status?: WasteReportStatus;

  @ApiPropertyOptional({ enum: PlasticCategory })
  @IsOptional()
  @IsEnum(PlasticCategory)
  category?: PlasticCategory;
}
