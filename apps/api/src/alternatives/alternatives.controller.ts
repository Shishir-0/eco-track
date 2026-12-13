import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PlasticCategory, UserRole } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AlternativesService } from './alternatives.service';
import {
  AdoptAlternativeDto,
  CreateAlternativeDto,
  UpdateAdoptionDto,
  UpdateAlternativeDto,
} from './dto/alternatives.dto';

@ApiTags('Sustainable Alternatives')
@ApiBearerAuth()
@Controller('alternatives')
export class AlternativesController {
  constructor(private readonly alternativesService: AlternativesService) {}

  @Get()
  @ApiOperation({ summary: 'Browse sustainable alternative catalogue' })
  list(@Query('category') category?: PlasticCategory, @Query('search') search?: string) {
    return this.alternativesService.listAlternatives(category, search);
  }

  @Get('recommendations')
  @ApiOperation({ summary: 'Get personalized alternative recommendations ranked by consumption history' })
  recommendations(@CurrentUser() user: RequestUser) {
    return this.alternativesService.getRecommendations(user.id);
  }

  @Post('adoptions')
  @ApiOperation({ summary: 'Adopt or bookmark a sustainable alternative' })
  adopt(@CurrentUser() user: RequestUser, @Body() dto: AdoptAlternativeDto) {
    return this.alternativesService.adoptOrTrack(user.id, dto);
  }

  @Get('adoptions')
  @ApiOperation({ summary: 'List user adopted and tracked alternatives' })
  adoptions(@CurrentUser() user: RequestUser) {
    return this.alternativesService.listUserAdoptions(user.id);
  }

  @Patch('adoptions/:id')
  @ApiOperation({ summary: 'Update status or notes of a tracked adoption' })
  updateAdoption(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateAdoptionDto,
  ) {
    return this.alternativesService.updateAdoption(user.id, id, dto);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a sustainable alternative in the catalogue' })
  create(@Body() dto: CreateAlternativeDto) {
    return this.alternativesService.createAlternative(dto);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a sustainable alternative in the catalogue' })
  update(@Param('id') id: string, @Body() dto: UpdateAlternativeDto) {
    return this.alternativesService.updateAlternative(id, dto);
  }
}
