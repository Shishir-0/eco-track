import { Controller, Get, Header, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics & Impact Engine')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @ApiBearerAuth()
  @Get('user')
  @ApiOperation({ summary: 'Get authenticated user sustainability dashboard & impact metrics' })
  @ApiQuery({ name: 'days', required: false, example: 30 })
  getUserAnalytics(@CurrentUser() user: RequestUser, @Query('days') days?: string) {
    const parsedDays = Math.min(365, Math.max(1, Number(days) || 30));
    return this.analyticsService.getUserAnalytics(user.id, parsedDays);
  }

  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Get('institution')
  @ApiOperation({ summary: 'Get institution-scoped sustainability analytics' })
  getInstitutionAnalytics(
    @CurrentUser() user: RequestUser,
    @Query('institutionId') institutionId?: string,
    @Query('days') days?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    const parsedDays = Math.min(365, Math.max(1, Number(days) || 30));
    return this.analyticsService.getInstitutionAnalytics(user, institutionId, parsedDays, departmentId);
  }

  @Public()
  @Get('impact')
  @ApiOperation({ summary: 'Get public aggregate impact summary with sample/live disclosure' })
  getPublicImpact() {
    return this.analyticsService.getPublicImpactStats();
  }

  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Get('export/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiOperation({ summary: 'Export institutional sustainability report as CSV' })
  async exportCsv(
    @CurrentUser() user: RequestUser,
    @Res() res: Response,
    @Query('institutionId') institutionId?: string,
    @Query('days') days?: string,
  ) {
    const parsedDays = Math.min(365, Math.max(1, Number(days) || 30));
    const csv = await this.analyticsService.generateInstitutionCsv(user, institutionId, parsedDays);
    res.setHeader('Content-Disposition', 'attachment; filename="ecotrack-sustainability-report.csv"');
    res.send(csv);
  }

  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Get('export/pdf')
  @Header('Content-Type', 'application/pdf')
  @ApiOperation({ summary: 'Export institutional sustainability report as PDF' })
  async exportPdf(
    @CurrentUser() user: RequestUser,
    @Res() res: Response,
    @Query('institutionId') institutionId?: string,
    @Query('days') days?: string,
  ) {
    const parsedDays = Math.min(365, Math.max(1, Number(days) || 30));
    const pdf = await this.analyticsService.generateInstitutionPdf(user, institutionId, parsedDays);
    res.setHeader('Content-Disposition', 'attachment; filename="ecotrack-sustainability-report.pdf"');
    res.send(pdf);
  }
}
