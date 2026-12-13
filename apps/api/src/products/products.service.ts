import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PlasticCategory, UserRole } from '@prisma/client';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto/products.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async listProducts(query: { category?: PlasticCategory; search?: string; includeInactive?: boolean }, institutionId?: string | null) {
    return this.prisma.plasticProduct.findMany({
      where: {
        ...(query.includeInactive ? {} : { isActive: true }),
        ...(query.category ? { category: query.category } : {}),
        ...(query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: 'insensitive' } },
                { description: { contains: query.search, mode: 'insensitive' } },
              ],
            }
          : {}),
        OR: [{ institutionId: null }, ...(institutionId ? [{ institutionId }] : [])],
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async createProduct(dto: CreateProductDto, actor: RequestUser) {
    return this.prisma.plasticProduct.create({
      data: {
        name: dto.name.trim(),
        category: dto.category,
        estimatedWeightGrams: dto.estimatedWeightGrams,
        unit: dto.unit?.trim() || 'piece',
        description: dto.description.trim(),
        institutionId: actor.role === UserRole.INSTITUTION_ADMIN ? actor.institutionId : null,
      },
    });
  }

  async updateProduct(id: string, dto: UpdateProductDto, actor: RequestUser) {
    const product = await this.prisma.plasticProduct.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    if (
      actor.role === UserRole.INSTITUTION_ADMIN &&
      product.institutionId !== null &&
      product.institutionId !== actor.institutionId
    ) {
      throw new ForbiddenException('Cannot modify another institution product');
    }

    return this.prisma.$transaction(async (tx) => {
      if (
        dto.estimatedWeightGrams !== undefined &&
        dto.estimatedWeightGrams !== product.estimatedWeightGrams
      ) {
        await tx.productWeightHistory.create({
          data: {
            productId: product.id,
            previousWeightGrams: product.estimatedWeightGrams,
            newWeightGrams: dto.estimatedWeightGrams,
            changedByUserId: actor.id,
            reason: dto.weightChangeReason ?? 'Catalogue estimate updated by administrator',
          },
        });
      }

      return tx.plasticProduct.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.estimatedWeightGrams !== undefined
            ? { estimatedWeightGrams: dto.estimatedWeightGrams }
            : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    });
  }

  async deactivateProduct(id: string, actor: RequestUser) {
    const product = await this.prisma.plasticProduct.findUnique({ where: { id } });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    if (
      actor.role === UserRole.INSTITUTION_ADMIN &&
      product.institutionId !== actor.institutionId
    ) {
      throw new ForbiddenException('Cannot deactivate another institution or global product');
    }
    return this.prisma.plasticProduct.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
