import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsString, IsUUID, Min, ValidateNested } from 'class-validator';

export class QuizAnswerDto {
  @ApiProperty()
  @IsUUID()
  questionId!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  selectedIndex!: number;
}

export class SubmitQuizDto {
  @ApiProperty({ type: [QuizAnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizAnswerDto)
  answers!: QuizAnswerDto[];
}

export class PredictWasteImageDto {
  @ApiProperty({ description: 'Uploaded filename or keyword hint for heuristic/vision assistant' })
  @IsString()
  filenameOrHint!: string;
}
