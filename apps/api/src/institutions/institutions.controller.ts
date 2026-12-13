import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateDepartmentDto, CreateInstitutionDto, UpdateInstitutionDto } from './dto/institutions.dto';
import { InstitutionsService } from './institutions.service';

@ApiTags('Institutions')
@Controller('institutions')
export class InstitutionsController {
  constructor(private readonly institutionsService: InstitutionsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List active institutions and their departments' })
  listInstitutions() {
    return this.institutionsService.listInstitutions();
  }

  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a new institution (Super Admin)' })
  createInstitution(@Body() dto: CreateInstitutionDto) {
    return this.institutionsService.createInstitution(dto);
  }

  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update institution details' })
  updateInstitution(
    @Param('id') id: string,
    @Body() dto: UpdateInstitutionDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.institutionsService.updateInstitution(id, dto, user);
  }

  @Public()
  @Get(':id/departments')
  @ApiOperation({ summary: 'List departments for an institution' })
  listDepartments(@Param('id') id: string) {
    return this.institutionsService.listDepartments(id);
  }

  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN)
  @Post(':id/departments')
  @ApiOperation({ summary: 'Create a department inside an institution' })
  createDepartment(
    @Param('id') id: string,
    @Body() dto: CreateDepartmentDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.institutionsService.createDepartment(id, dto, user);
  }

  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN, UserRole.INSTITUTION_ADMIN)
  @Delete(':id/departments/:deptId')
  @ApiOperation({ summary: 'Delete a department' })
  deleteDepartment(
    @Param('id') id: string,
    @Param('deptId') deptId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.institutionsService.deleteDepartment(id, deptId, user);
  }
}
