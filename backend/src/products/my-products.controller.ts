import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MyProductsQueryDto } from './dto/product-query.dto';
import { ProductsService } from './products.service';

/**
 * "My products" lives on the users resource because that is how the dashboard
 * calls it, but the payload is identical to a catalog card.
 */
@ApiTags('products')
@Controller('users/me/products')
export class MyProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'The products the caller listed' })
  @ApiOkResponse({ description: 'Page of the caller\'s product cards' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async list(@CurrentUser('id') userId: string, @Query() query: MyProductsQueryDto) {
    return this.productsService.listMine(userId, query);
  }
}
