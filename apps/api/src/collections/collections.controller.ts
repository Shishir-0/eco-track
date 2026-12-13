import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CollectionStatus, UserRole } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CollectionsService } from './collections.service';
import {
  CreateCollectionAssignmentDto,
  SubmitCollectionEvidenceDto,
  UpdateCollectionStatusDto,
} from './dto/collections.dto';

@ApiTags('Waste Collections')
@ApiBearerAuth()
@Controller('collections')
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Roles(UserRole.WASTE_PARTNER, UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Get()
  @ApiOperation({ summary: 'List collection assignments scoped by role' })
  list(@CurrentUser() user: RequestUser, @Query('status') status?: CollectionStatus) {
    return this.collectionsService.list(user, status);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Get('partners')
  @ApiOperation({ summary: 'List available waste management partners' })
  partners() {
    return this.collectionsService.listPartners();
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Assign a collection task to a waste management partner' })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateCollectionAssignmentDto) {
    return this.collectionsService.createAssignment(user, dto);
  }

  @Roles(UserRole.WASTE_PARTNER, UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id/status')
  @ApiOperation({ summary: 'Update collection assignment lifecycle status' })
  updateStatus(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateCollectionStatusDto,
  ) {
    return this.collectionsService.updateStatus(user, id, dto);
  }

  @Roles(UserRole.WASTE_PARTNER, UserRole.SUPER_ADMIN)
  @Post(':id/evidence')
  @ApiOperation({ summary: 'Submit physical collected weight, facility, and photo evidence' })
  submitEvidence(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: SubmitCollectionEvidenceDto,
  ) {
    return this.collectionsService.submitEvidence(user, id, dto);
  }
}
