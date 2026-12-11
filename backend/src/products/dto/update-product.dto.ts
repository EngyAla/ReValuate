import { PartialType } from '@nestjs/swagger';

import { ProductInputDto } from './create-product.dto';

/**
 * Every field is optional, but a field that is present must still be a valid
 * dataset value; `ProductsService` additionally rejects `null`, because null is
 * "clear this attribute" and the schema has no nullable model inputs.
 */
export class UpdateProductDto extends PartialType(ProductInputDto) {}
