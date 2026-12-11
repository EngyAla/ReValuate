import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiGatewayTimeoutResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PRODUCT_INPUT_EXAMPLE } from '../products/dto/create-product.dto';
import { ListEvaluationsQueryDto } from './dto/list-evaluations.query';
import { EvaluationsService } from './evaluations.service';

const productIdParam = {
  name: 'id',
  format: 'uuid',
  description: 'Id of a product owned by the caller.',
};

const savedExample = {
  id: 'd8f2c6a4-2c1b-4f4e-8b6a-52e0c8e1a7f3',
  product: {
    id: '3f1b6c1e-6f2f-4a4e-9d0e-1f2a3b4c5d6e',
    name: 'Vintage denim jacket',
    thumbnailUrl: 'https://res.cloudinary.com/demo/image/upload/v1/products/jacket.jpg',
  },
  priceCategory: 'FROM_50_TO_100',
  priceCategoryLabel: '50–100',
  usageOutcome: 'REUSE',
  usageOutcomeLabel: 'Reuse',
  attributeSnapshot: PRODUCT_INPUT_EXAMPLE,
  attributeLabels: {
    cut: 'Regular, C-Collar',
    stains: 'No Stains',
    smell: 'No Smell',
    season: 'All',
    condition: '4',
    pattern: 'No Pattern',
    material: '100% Cotton',
    pilling: '5',
    size: 'M',
    holes: 'No Holes',
    colors: 'Black, White',
    trend: 'Denim',
    category: 'Ladies',
    brand: 'H&M',
    type: 'Jacket',
    styleHoles: 'No',
  },
  evaluatedAt: '2026-12-07T09:32:00.000Z',
  isStale: false,
  createdAt: '2026-12-07T09:32:00.000Z',
  updatedAt: '2026-12-07T09:32:00.000Z',
};

@ApiTags('evaluations')
@Controller()
export class EvaluationsController {
  constructor(private readonly evaluationsService: EvaluationsService) {}

  @Post('products/:id/evaluations')
  @ApiOperation({
    summary: 'Save (or replace) the evaluation of a product',
    description:
      'Re-runs both models against the product as it is right now, then upserts the single evaluation row for ' +
      'that product. The 16 inputs are stored next to the result so a later edit makes the saved evaluation ' +
      'report `isStale: true` instead of showing a result that no longer describes the garment.',
  })
  @ApiParam(productIdParam)
  @ApiCreatedResponse({ description: 'The saved evaluation', schema: { example: { data: savedExample } } })
  @ApiBadRequestResponse({ description: 'An unknown product id was supplied' })
  @ApiForbiddenResponse({ description: 'FORBIDDEN - the caller does not own the product' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  @ApiUnprocessableEntityResponse({ description: 'PRODUCT_ATTRIBUTES_INCOMPLETE' })
  @ApiBadGatewayResponse({ description: 'ML_UNAVAILABLE, ML_INVALID_RESPONSE or ML_PARTIAL_FAILURE' })
  @ApiGatewayTimeoutResponse({ description: 'ML_TIMEOUT' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async save(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.evaluationsService.save(id, userId);
  }

  @Get('evaluations')
  @ApiOperation({
    summary: 'Prediction history (saved evaluations)',
    description:
      'Only the caller\'s own evaluations. "All" is expressed by omitting the filter, never by sending ' +
      '`priceCategory=All`.',
  })
  @ApiOkResponse({
    description: 'Page of saved evaluations, newest first by default',
    schema: {
      example: {
        data: [
          {
            id: savedExample.id,
            product: savedExample.product,
            priceCategory: savedExample.priceCategory,
            priceCategoryLabel: savedExample.priceCategoryLabel,
            usageOutcome: savedExample.usageOutcome,
            usageOutcomeLabel: savedExample.usageOutcomeLabel,
            evaluatedAt: savedExample.evaluatedAt,
            isStale: false,
          },
        ],
        meta: {
          page: 1,
          pageSize: 10,
          total: 1,
          totalPages: 1,
          appliedFilters: {
            q: null,
            priceCategory: [],
            usage: [],
            sort: 'evaluated_desc',
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'An unknown filter value was requested' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async list(@CurrentUser('id') userId: string, @Query() query: ListEvaluationsQueryDto) {
    return this.evaluationsService.list(userId, query);
  }

  @Get('evaluations/:id')
  @ApiOperation({
    summary: 'One saved evaluation',
    description:
      'Returns the classification-time snapshot and its labels. Another member\'s evaluation answers 404, ' +
      'exactly like a non-existent id.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Evaluation id.' })
  @ApiOkResponse({ description: 'The saved evaluation', schema: { example: { data: savedExample } } })
  @ApiNotFoundResponse({ description: 'EVALUATION_NOT_FOUND' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async findOne(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.evaluationsService.findOne(id, userId);
  }
}
