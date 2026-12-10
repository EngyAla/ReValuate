import { Injectable } from '@nestjs/common';

import { MachineLearningService } from './machine-learning.service';
import {
  CombinedPredictionResponse,
  PricePredictionResponse,
  UsagePredictionResponse,
  toCombinedResponse,
  toPriceResponse,
  toUsageResponse,
} from './prediction.mapper';
import { toMlRequest } from './product-to-ml.mapper';
import { ProductsService } from '../products/products.service';

/**
 * Orchestrates one prediction call: ownership, mapping, model, envelope.
 *
 * The HTTP details live in `MachineLearningService` and the ownership rules in
 * `ProductsService`; this class only decides the order and which response shape
 * each endpoint returns.
 */
@Injectable()
export class PredictionsService {
  constructor(
    private readonly products: ProductsService,
    private readonly machineLearning: MachineLearningService,
  ) {}

  async predictPrice(productId: string, ownerId: string): Promise<PricePredictionResponse> {
    const product = await this.products.requireOwned(productId, ownerId);
    const price = await this.machineLearning.predictPrice(toMlRequest(product));
    return toPriceResponse(product, price);
  }

  async predictUsage(productId: string, ownerId: string): Promise<UsagePredictionResponse> {
    const product = await this.products.requireOwned(productId, ownerId);
    const usage = await this.machineLearning.predictUsage(toMlRequest(product));
    return toUsageResponse(product, usage);
  }

  async predictBoth(productId: string, ownerId: string): Promise<CombinedPredictionResponse> {
    const product = await this.products.requireOwned(productId, ownerId);
    const { price, usage } = await this.machineLearning.predictBoth(toMlRequest(product));
    return toCombinedResponse(product, price, usage);
  }
}
