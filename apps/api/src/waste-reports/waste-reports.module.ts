import { Module } from '@nestjs/common';
import { WasteReportsController } from './waste-reports.controller';
import { WasteReportsService } from './waste-reports.service';

@Module({
  controllers: [WasteReportsController],
  providers: [WasteReportsService],
  exports: [WasteReportsService],
})
export class WasteReportsModule {}
