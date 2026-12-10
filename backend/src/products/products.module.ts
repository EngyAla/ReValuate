import { Module } from '@nestjs/common';

import { MyProductsController } from './my-products.controller';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  controllers: [ProductsController, MyProductsController],
  providers: [ProductsService],
  // The prediction module resolves ownership through this service instead of
  // re-implementing the 404/403 rules.
  exports: [ProductsService],
})
export class ProductsModule {}
