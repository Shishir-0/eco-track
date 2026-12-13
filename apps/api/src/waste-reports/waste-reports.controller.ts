import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import {
  CreateWasteReportDto,
  UpdateWasteReportStatusDto,
  WasteReportQueryDto,
} from './dto/waste-reports.dto';
import { WasteReportsService } from './waste-reports.service';

@ApiTags('Waste Reports')
@ApiBearerAuth()
@Controller('waste-reports')
export class WasteReportsController {
  constructor(private readonly wasteReportsService: WasteReportsService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a plastic littering report with coordinates & photo' })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateWasteReportDto) {
    return this.wasteReportsService.create(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List waste reports scoped by role and institution' })
  findAll(@CurrentUser() user: RequestUser, @Query() query: WasteReportQueryDto) {
    return this.wasteReportsService.findAll(user, query);
  }

  @Get('hotspots')
  @ApiOperation({ summary: 'Get spatial litter hotspots using PostGIS/coordinate clustering' })
  hotspots(@CurrentUser() user: RequestUser) {
    return this.wasteReportsService.getHotspots(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get detailed waste report and timeline' })
  findOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.wasteReportsService.findOne(user, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update waste report workflow status' })
  updateStatus(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateWasteReportStatusDto,
  ) {
    return this.wasteReportsService.updateStatus(user, id, dto);
  }
}
