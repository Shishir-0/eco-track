import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { NotificationType, Prisma, UserRole } from '@prisma/client';
import { IsBoolean, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { AnalyticsModule } from '../analytics/analytics.module';
import { AnalyticsService } from '../analytics/analytics.service';
import { AuditService } from '../common/audit/audit.service';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

export class AdminUpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}

export class CreateAnnouncementDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  title!: string;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  message!: string;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analyticsService: AnalyticsService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  getDashboard(actor: RequestUser, institutionId?: string, days = 30) {
    return this.analyticsService.getInstitutionAnalytics(actor, institutionId, days);
  }

  async listUsers(actor: RequestUser, query: PaginationQueryDto & { role?: UserRole; institutionId?: string }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const scopedInstId =
      actor.role === UserRole.SUPER_ADMIN
        ? query.institutionId
        : actor.institutionId ?? '__none__';

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(scopedInstId ? { userInstitutions: { some: { institutionId: scopedInstId } } } : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(query.search
        ? {
            OR: [
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          isActive: true,
          isEmailVerified: true,
          sustainabilityPoints: true,
          currentStreak: true,
          createdAt: true,
          userInstitutions: {
            where: { isPrimary: true },
            include: {
              institution: { select: { id: true, name: true } },
              department: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async updateUser(actor: RequestUser, targetUserId: string, dto: AdminUpdateUserDto) {
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: { userInstitutions: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }

    if (actor.role === UserRole.INSTITUTION_ADMIN) {
      const inSameInst = target.userInstitutions.some(
        (ui) => ui.institutionId === actor.institutionId,
      );
      if (!inSameInst) {
        throw new ForbiddenException('Cannot manage users outside your institution');
      }
      if (dto.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenException('Only Super Admins can assign SUPER_ADMIN role');
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
      },
    });

    await this.auditService.log({
      actorId: actor.id,
      institutionId: actor.institutionId,
      action: 'ADMIN_USER_UPDATED',
      entityType: 'User',
      entityId: targetUserId,
      details: { ...dto },
    });

    return updated;
  }

  async listReports(actor: RequestUser, institutionId?: string) {
    const scopedInstId =
      actor.role === UserRole.SUPER_ADMIN
        ? institutionId
        : actor.institutionId ?? '__none__';

    return this.prisma.wasteReport.findMany({
      where: scopedInstId ? { institutionId: scopedInstId } : {},
      include: {
        reporter: { select: { id: true, firstName: true, lastName: true, email: true } },
        institution: { select: { id: true, name: true } },
      },
      orderBy: { reportedAt: 'desc' },
      take: 100,
    });
  }

  async listCollections(actor: RequestUser, institutionId?: string) {
    const scopedInstId =
      actor.role === UserRole.SUPER_ADMIN
        ? institutionId
        : actor.institutionId ?? '__none__';

    return this.prisma.collectionAssignment.findMany({
      where: scopedInstId ? { institutionId: scopedInstId } : {},
      include: {
        partner: { select: { id: true, firstName: true, lastName: true, email: true } },
        institution: { select: { id: true, name: true } },
        collectionRecord: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async listAuditLogs(actor: RequestUser) {
    return this.prisma.auditLog.findMany({
      where:
        actor.role === UserRole.SUPER_ADMIN
          ? {}
          : { institutionId: actor.institutionId ?? '__none__' },
      include: {
        actor: { select: { id: true, email: true, firstName: true, lastName: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async sendAnnouncement(actor: RequestUser, dto: CreateAnnouncementDto) {
    const instId = actor.institutionId;
    const members = await this.prisma.userInstitution.findMany({
      where: instId ? { institutionId: instId } : {},
      select: { userId: true },
    });

    await Promise.all(
      members.map((m) =>
        this.notificationsService.dispatch({
          userId: m.userId,
          type: NotificationType.ADMIN_ANNOUNCEMENT,
          title: dto.title.trim(),
          message: dto.message.trim(),
        }),
      ),
    );

    return { sentCount: members.length };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get institution admin dashboard KPIs and analytics' })
  dashboard(
    @CurrentUser() user: RequestUser,
    @Query('institutionId') institutionId?: string,
    @Query('days') days?: string,
  ) {
    return this.adminService.getDashboard(user, institutionId, Number(days) || 30);
  }

  @Get('users')
  @ApiOperation({ summary: 'List and search users within institution scope' })
  users(
    @CurrentUser() user: RequestUser,
    @Query() query: PaginationQueryDto & { role?: UserRole; institutionId?: string },
  ) {
    return this.adminService.listUsers(user, query);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Update user status or role within permissions' })
  updateUser(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: AdminUpdateUserDto,
  ) {
    return this.adminService.updateUser(user, id, dto);
  }

  @Get('reports')
  @ApiOperation({ summary: 'List waste reports in institution scope' })
  reports(@CurrentUser() user: RequestUser, @Query('institutionId') institutionId?: string) {
    return this.adminService.listReports(user, institutionId);
  }

  @Get('collections')
  @ApiOperation({ summary: 'List collection assignments in institution scope' })
  collections(@CurrentUser() user: RequestUser, @Query('institutionId') institutionId?: string) {
    return this.adminService.listCollections(user, institutionId);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'View security and administrative audit logs' })
  auditLogs(@CurrentUser() user: RequestUser) {
    return this.adminService.listAuditLogs(user);
  }

  @Post('announcements')
  @ApiOperation({ summary: 'Broadcast announcement to institution members' })
  announce(@CurrentUser() user: RequestUser, @Body() dto: CreateAnnouncementDto) {
    return this.adminService.sendAnnouncement(user, dto);
  }
}

@Module({
  imports: [AnalyticsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
