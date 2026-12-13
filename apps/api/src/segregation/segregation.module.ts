import { Module } from '@nestjs/common';
import { SegregationController } from './segregation.controller';
import { SegregationService } from './segregation.service';

@Module({
  controllers: [SegregationController],
  providers: [SegregationService],
  exports: [SegregationService],
})
export class SegregationModule {}
