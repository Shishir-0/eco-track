import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChallengeFrequency, ChallengeLifecycleStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateChallengeDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  description!: string;

  @ApiProperty({ enum: ChallengeFrequency })
  @IsEnum(ChallengeFrequency)
  frequency!: ChallengeFrequency;

  @ApiProperty({ example: 7 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  targetCount!: number;

  @ApiProperty({ example: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(500)
  pointsReward!: number;

  @ApiProperty()
  @IsDateString()
  startsAt!: string;

  @ApiProperty()
  @IsDateString()
  endsAt!: string;

  @ApiPropertyOptional({ default: 'ACTIVITY_OR_CHECKIN' })
  @IsOptional()
  @IsString()
  verificationRule?: string;
}

export class RecordChallengeProgressDto {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  increment = 1;
}

export class UpdateChallengeDto {
  @ApiPropertyOptional({ enum: ChallengeLifecycleStatus })
  @IsOptional()
  @IsEnum(ChallengeLifecycleStatus)
  status?: ChallengeLifecycleStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}
