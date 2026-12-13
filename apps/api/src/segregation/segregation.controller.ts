import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { WasteStream } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { PredictWasteImageDto, SubmitQuizDto } from './dto/segregation.dto';
import { SegregationService } from './segregation.service';

@ApiTags('Waste Segregation')
@ApiBearerAuth()
@Controller('segregation')
export class SegregationController {
  constructor(private readonly segregationService: SegregationService) {}

  @Get()
  @ApiOperation({ summary: 'List waste segregation guides' })
  list(
    @Query('wasteStream') wasteStream?: WasteStream,
    @Query('jurisdiction') jurisdiction?: string,
  ) {
    return this.segregationService.listGuides(wasteStream, jurisdiction);
  }

  @Get('search')
  @ApiOperation({ summary: 'Search waste segregation guides by item or material' })
  search(@Query('q') q = '') {
    return this.segregationService.searchGuides(q);
  }

  @Get('quiz/questions')
  @ApiOperation({ summary: 'Fetch interactive waste segregation quiz questions' })
  getQuiz() {
    return this.segregationService.getQuizQuestions();
  }

  @Post('quiz/submit')
  @ApiOperation({ summary: 'Submit waste segregation quiz answers for backend scoring' })
  submitQuiz(@CurrentUser() user: RequestUser, @Body() dto: SubmitQuizDto) {
    return this.segregationService.submitQuiz(user.id, dto);
  }

  @Post('predict')
  @ApiOperation({ summary: 'AI-assisted waste stream prediction (clearly labelled as prediction)' })
  predict(@Body() dto: PredictWasteImageDto) {
    return this.segregationService.predictFromHint(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get detailed segregation instructions for an item' })
  getOne(@Param('id') id: string) {
    return this.segregationService.getGuide(id);
  }
}
