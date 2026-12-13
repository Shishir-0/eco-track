import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PlasticCategory, UserRole } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CreateProductDto, UpdateProductDto } from './dto/products.dto';
import { ProductsService } from './products.service';

@ApiTags('Plastic Products')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List plastic products and configurable weight estimates' })
  @ApiQuery({ name: 'category', enum: PlasticCategory, required: false })
  @ApiQuery({ name: 'search', required: false })
  list(
    @CurrentUser() user: RequestUser,
    @Query('category') category?: PlasticCategory,
    @Query('search') search?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.productsService.listProducts(
      {
        category,
        search,
        includeInactive: includeInactive === 'true',
      },
      user.institutionId,
    );
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a configurable plastic product' })
  create(@Body() dto: CreateProductDto, @CurrentUser() user: RequestUser) {
    return this.productsService.createProduct(dto, user);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a plastic product and record weight change history' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.productsService.updateProduct(id, dto, user);
  }

  @Roles(UserRole.INSTITUTION_ADMIN, UserRole.SUPER_ADMIN)
  @Delete(':id')
  @ApiOperation({ summary: 'Deactivate a plastic product' })
  remove(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.productsService.deactivateProduct(id, user);
  }
}
