import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../common/decorators/public.decorator';
import { CatalogOptions } from './catalog.constants';
import { CatalogService } from './catalog.service';

/**
 * Every dropdown on the Add Product screen reads from this endpoint, so the
 * client can never offer a value the models were not trained on.
 */
@ApiTags('catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Public()
  @Get('options')
  @Header('Cache-Control', 'public, max-age=3600')
  @ApiOperation({
    summary: 'Dropdown vocabularies for the 16 product attributes',
    description:
      'Option lists in dataset order. `condition` and `pilling` return numeric values 1-5; ' +
      '`styleHoles` returns booleans. `priceCategory` and `circularUsage` are the labels of ' +
      'the ML outputs and are not product inputs.',
  })
  @ApiOkResponse({
    description: 'All option lists (lists are truncated in this example)',
    schema: {
      example: {
        data: {
          category: [
            { value: 'Ladies', label: 'Ladies' },
            { value: 'Children', label: 'Children' },
            { value: 'Men', label: 'Men' },
            { value: 'Unisex', label: 'Unisex' },
          ],
          size: [
            { value: 'M', label: 'M' },
            { value: 'L', label: 'L' },
            { value: 'KIDS', label: 'KIDS' },
          ],
          colors: [
            { value: 'Black', label: 'Black' },
            { value: 'Blue', label: 'Blue' },
          ],
          condition: [
            { value: 1, label: '1' },
            { value: 5, label: '5' },
          ],
          styleHoles: [
            { value: true, label: 'Yes' },
            { value: false, label: 'No' },
          ],
          priceCategory: [
            { value: 'UNDER_50', label: 'Less than 50' },
            { value: 'FROM_50_TO_100', label: '50–100' },
            { value: 'FROM_100_TO_150', label: '100–150' },
          ],
          circularUsage: [
            { value: 'REUSE', label: 'Reuse' },
            { value: 'EXPORT', label: 'Export' },
            { value: 'RECYCLE', label: 'Recycle' },
          ],
        },
      },
    },
  })
  getOptions(): CatalogOptions {
    return this.catalogService.getOptions();
  }
}
