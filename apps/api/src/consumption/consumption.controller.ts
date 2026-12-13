import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { ConsumptionService } from './consumption.service';
import { ConsumptionQueryDto, CreateConsumptionDto, UpdateConsumptionDto } from './dto/consumption.dto';

@ApiTags('Consumption Tracker')
@ApiBearerAuth()
@Controller('consumption')
export class ConsumptionController {
  constructor(private readonly consumptionService: ConsumptionService) {}

  @Post()
  @ApiOperation({ summary: 'Record a plastic consumption entry' })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateConsumptionDto) {
    return this.consumptionService.create(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List paginated, filterable consumption logs' })
  findAll(@CurrentUser() user: RequestUser, @Query() query: ConsumptionQueryDto) {
    return this.consumptionService.findAll(user, query);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get daily, weekly, and monthly consumption summaries' })
  getSummary(@CurrentUser() user: RequestUser) {
    return this.consumptionService.getSummary(user.id);
  }

  @Get('trends')
  @ApiOperation({ summary: 'Get time-series consumption trends and category breakdown' })
  getTrends(@CurrentUser() user: RequestUser, @Query('days') days?: string) {
    const parsedDays = Math.min(365, Math.max(7, Number(days) || 30));
    return this.consumptionService.getTrends(user.id, parsedDays);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a consumption entry' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateConsumptionDto,
  ) {
    return this.consumptionService.update(user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a consumption entry' })
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.consumptionService.softDelete(user, id);
  }
}
