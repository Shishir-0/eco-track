import { Body, Controller, ForbiddenException, Get, Injectable, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { IsDateString, IsOptional, IsString, MinLength } from 'class-validator';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PrismaService } from '../common/prisma/prisma.service';

export class CreateCampaignDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  description!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bannerUrl?: string;

  @ApiProperty()
  @IsDateString()
  startsAt!: string;

  @ApiProperty()
  @IsDateString()
  endsAt!: string;

  @ApiProperty()
  @IsString()
  targetGoal!: string;
}

export class UpdateCampaignDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

@Injectable()
export class CampaignsService {
  constructor(private readonly prisma: PrismaService) {}

  list(user: RequestUser) {
    return this.prisma.campaign.findMany({
      where:
        user.role === UserRole.SUPER_ADMIN
          ? {}
          : { institutionId: user.institutionId ?? '__none__' },
      include: { institution: { select: { id: true, name: true } } },
      orderBy: { startsAt: 'desc' },
    });
  }

  create(user: RequestUser, dto: CreateCampaignDto) {
    if (!user.institutionId) {
      throw new ForbiddenException('Institution membership required to create campaigns');
    }
    return this.prisma.campaign.create({
      data: {
        institutionId: user.institutionId,
        createdById: user.id,
        title: dto.title.trim(),
        description: dto.description.trim(),
        bannerUrl: dto.bannerUrl ?? null,
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
        targetGoal: dto.targetGoal.trim(),
      },
    });
  }

  async update(user: RequestUser, id: string, dto: UpdateCampaignDto) {
    const camp = await this.prisma.campaign.findUnique({ where: { id } });
    if (!camp) throw new NotFoundException('Campaign not found');
    if (user.role === UserRole.INSTITUTION_ADMIN && camp.institutionId !== user.institutionId) {
      throw new ForbiddenException('Cross-institution campaign access denied');
    }
    return this.prisma.campaign.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
      },
    });
  }
}

@ApiTags('Campaigns')
@ApiBearerAuth()
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly campaignsService: CampaignsService) {}

  @Get()
  @ApiOperation({ summary: 'List institutional sustainability campaigns' })
  list(@CurrentUser() user: RequestUser) {
    return this.campaignsService.list(user);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a sustainability campaign' })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateCampaignDto) {
    return this.campaignsService.create(user, dto);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a sustainability campaign' })
  update(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateCampaignDto,
  ) {
    return this.campaignsService.update(user, id, dto);
  }
}

@Module({
  controllers: [CampaignsController],
  providers: [CampaignsService],
  exports: [CampaignsService],
})
export class CampaignsModule {}
