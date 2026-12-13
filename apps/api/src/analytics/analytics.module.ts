import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { ImpactEngineService } from './impact-engine.service';

@Module({
  controllers: [AnalyticsController],
  providers: [ImpactEngineService, AnalyticsService],
  exports: [ImpactEngineService, AnalyticsService],
})
export class AnalyticsModule {}
