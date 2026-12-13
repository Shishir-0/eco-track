import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateDepartmentDto, CreateInstitutionDto, UpdateInstitutionDto } from './dto/institutions.dto';

@Injectable()
export class InstitutionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listInstitutions() {
    return this.prisma.institution.findMany({
      where: { isActive: true },
      include: {
        departments: { orderBy: { name: 'asc' } },
        _count: { select: { userInstitutions: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createInstitution(dto: CreateInstitutionDto) {
    const existing = await this.prisma.institution.findUnique({ where: { slug: dto.slug.trim().toLowerCase() } });
    if (existing) {
      throw new ConflictException('Institution slug already exists');
    }
    return this.prisma.institution.create({
      data: {
        name: dto.name.trim(),
        slug: dto.slug.trim().toLowerCase(),
        type: dto.type ?? 'COLLEGE',
        city: dto.city.trim(),
        state: dto.state.trim(),
        country: dto.country ?? 'India',
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
      },
    });
  }

  async updateInstitution(id: string, dto: UpdateInstitutionDto, actor: RequestUser) {
    if (actor.role === UserRole.INSTITUTION_ADMIN && actor.institutionId !== id) {
      throw new ForbiddenException('Cannot modify another institution');
    }
    const inst = await this.prisma.institution.findUnique({ where: { id } });
    if (!inst) {
      throw new NotFoundException('Institution not found');
    }
    return this.prisma.institution.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.state !== undefined ? { state: dto.state } : {}),
        ...(dto.isActive !== undefined && actor.role === UserRole.SUPER_ADMIN
          ? { isActive: dto.isActive }
          : {}),
      },
    });
  }

  async listDepartments(institutionId: string) {
    return this.prisma.department.findMany({
      where: { institutionId },
      include: { _count: { select: { userInstitutions: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async createDepartment(institutionId: string, dto: CreateDepartmentDto, actor: RequestUser) {
    if (actor.role === UserRole.INSTITUTION_ADMIN && actor.institutionId !== institutionId) {
      throw new ForbiddenException('Cannot manage departments of another institution');
    }
    const inst = await this.prisma.institution.findUnique({ where: { id: institutionId } });
    if (!inst) {
      throw new NotFoundException('Institution not found');
    }
    return this.prisma.department.create({
      data: {
        institutionId,
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
      },
    });
  }

  async deleteDepartment(institutionId: string, deptId: string, actor: RequestUser) {
    if (actor.role === UserRole.INSTITUTION_ADMIN && actor.institutionId !== institutionId) {
      throw new ForbiddenException('Cannot manage departments of another institution');
    }
    const dept = await this.prisma.department.findFirst({ where: { id: deptId, institutionId } });
    if (!dept) {
      throw new NotFoundException('Department not found');
    }
    await this.prisma.department.delete({ where: { id: deptId } });
    return { message: 'Department deleted' };
  }
}
