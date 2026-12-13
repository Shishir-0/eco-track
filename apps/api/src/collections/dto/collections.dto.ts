import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CollectionStatus, PlasticCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCollectionAssignmentDto {
  @ApiProperty()
  @IsUUID()
  partnerId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  wasteReportId?: string;

  @ApiProperty({ enum: PlasticCategory })
  @IsEnum(PlasticCategory)
  wasteCategory!: PlasticCategory;

  @ApiProperty({ example: 12.5 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  estimatedWeightKg!: number;

  @ApiProperty({ example: 'Hostel Block C Collection Bay' })
  @IsString()
  @MaxLength(250)
  locationText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  scheduledFor?: string;
}

export class UpdateCollectionStatusDto {
  @ApiProperty({ enum: CollectionStatus })
  @IsEnum(CollectionStatus)
  status!: CollectionStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  scheduledFor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  reasonOrNotes?: string;
}

export class SubmitCollectionEvidenceDto {
  @ApiProperty({ example: 14.2 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  actualWeightKg!: number;

  @ApiProperty({ example: 'GreenCycle Material Recovery Facility' })
  @IsString()
  @MaxLength(200)
  destinationFacility!: string;

  @ApiProperty({ example: 'Mechanical Recycling (Sorted PET/HDPE)' })
  @IsString()
  @MaxLength(150)
  disposalMethod!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  evidencePhotoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
