import { Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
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
import { PredictionsService } from './predictions.service';

const productIdParam = {
  name: 'id',
  format: 'uuid',
  description: 'Id of a product owned by the caller.',
};

const priceExample = {
  priceCategory: 'FROM_50_TO_100',
  priceCategoryLabel: '50–100',
  probabilities: [
    { value: 'UNDER_50', label: 'Less than 50', probability: 0.1241 },
    { value: 'FROM_50_TO_100', label: '50–100', probability: 0.7103 },
    { value: 'FROM_100_TO_150', label: '100–150', probability: 0.1656 },
  ],
};

const usageExample = {
  usageOutcome: 'REUSE',
  usageOutcomeLabel: 'Reuse',
  probabilities: [
    { value: 'REUSE', label: 'Reuse', probability: 0.8124 },
    { value: 'EXPORT', label: 'Export', probability: 0.1051 },
    { value: 'RECYCLE', label: 'Recycle', probability: 0.0825 },
  ],
};

const envelope = {
  productId: '3f1b6c1e-6f2f-4a4e-9d0e-1f2a3b4c5d6e',
  generatedAt: '2026-12-07T09:31:02.140Z',
  attributes: PRODUCT_INPUT_EXAMPLE,
};

@ApiTags('predictions')
@Controller('products/:id/predictions')
export class PredictionsController {
  constructor(private readonly predictionsService: PredictionsService) {}

  @Post('price')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Predict the price category',
    description:
      'Sends the 16 model inputs to POST /predict/price. Synchronous: the UI shows a blocking spinner ' +
      'until an answer arrives. Nothing is stored; use POST /products/:id/evaluations to save a result.',
  })
  @ApiParam(productIdParam)
  @ApiOkResponse({
    description: 'Predicted price category with the full class probabilities',
    schema: { example: { data: { ...envelope, price: priceExample } } },
  })
  @ApiForbiddenResponse({ description: 'FORBIDDEN - the caller does not own the product' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  @ApiUnprocessableEntityResponse({ description: 'PRODUCT_ATTRIBUTES_INCOMPLETE' })
  @ApiBadGatewayResponse({ description: 'ML_UNAVAILABLE or ML_INVALID_RESPONSE' })
  @ApiGatewayTimeoutResponse({ description: 'ML_TIMEOUT' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async price(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.predictionsService.predictPrice(id, userId);
  }

  @Post('usage')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Predict the circular usage outcome',
    description:
      'Sends the 16 model inputs to POST /predict/usage. The model answers with exactly one of ' +
      'REUSE, EXPORT or RECYCLE.',
  })
  @ApiParam(productIdParam)
  @ApiOkResponse({
    description: 'Predicted circular pathway with the full class probabilities',
    schema: { example: { data: { ...envelope, usage: usageExample } } },
  })
  @ApiForbiddenResponse({ description: 'FORBIDDEN - the caller does not own the product' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  @ApiUnprocessableEntityResponse({ description: 'PRODUCT_ATTRIBUTES_INCOMPLETE' })
  @ApiBadGatewayResponse({ description: 'ML_UNAVAILABLE or ML_INVALID_RESPONSE' })
  @ApiGatewayTimeoutResponse({ description: 'ML_TIMEOUT' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async usage(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.predictionsService.predictUsage(id, userId);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Predict price and usage together',
    description:
      'Calls both models with the same payload. The two results are independent: nothing is averaged ' +
      'or derived. If exactly one model fails the endpoint answers 502 ML_PARTIAL_FAILURE, so no ' +
      'half-result is ever presented as a full one.',
  })
  @ApiParam(productIdParam)
  @ApiOkResponse({
    description: 'Both results in one envelope',
    schema: { example: { data: { ...envelope, price: priceExample, usage: usageExample } } },
  })
  @ApiForbiddenResponse({ description: 'FORBIDDEN - the caller does not own the product' })
  @ApiNotFoundResponse({ description: 'PRODUCT_NOT_FOUND' })
  @ApiUnprocessableEntityResponse({ description: 'PRODUCT_ATTRIBUTES_INCOMPLETE' })
  @ApiBadGatewayResponse({ description: 'ML_UNAVAILABLE, ML_INVALID_RESPONSE or ML_PARTIAL_FAILURE' })
  @ApiGatewayTimeoutResponse({ description: 'ML_TIMEOUT' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  async both(@CurrentUser('id') userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.predictionsService.predictBoth(id, userId);
  }
}
