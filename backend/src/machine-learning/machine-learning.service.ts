import { Inject, Injectable, Logger } from '@nestjs/common';

import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { AppConfig } from '../config/configuration';
import { APP_CONFIG } from '../config/config.module';
import {
  PricePredictionPayload,
  UsagePredictionPayload,
  toPricePrediction,
  toUsagePrediction,
} from './prediction.mapper';
import { MlRequestPayload } from './product-to-ml.mapper';

export type MlModel = 'price' | 'usage';

/**
 * The two inference paths are fixed by the model owner. They are appended to
 * `ML_API_BASE_URL` verbatim: the older `/api/predict/...` prefix does not
 * exist on the deployed Space and answering 404 from it is indistinguishable
 * from the service being down.
 */
const MODEL_PATHS: Record<MlModel, string> = {
  price: '/predict/price',
  usage: '/predict/usage',
};

export interface CombinedPredictions {
  price: PricePredictionPayload;
  usage: UsagePredictionPayload;
}

/**
 * The only place that talks HTTP to the inference service.
 *
 * Everything above this class works with typed payloads: the controller never
 * sees a response object, and no other service is allowed to build a URL, set a
 * timeout or interpret a status code.
 */
@Injectable()
export class MachineLearningService {
  private readonly logger = new Logger(MachineLearningService.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.baseUrl = config.machineLearning.baseUrl.replace(/\/+$/, '');
    this.timeoutMs = config.machineLearning.timeoutMs;
  }

  async predictPrice(payload: MlRequestPayload): Promise<PricePredictionPayload> {
    return toPricePrediction(await this.post('price', payload));
  }

  async predictUsage(payload: MlRequestPayload): Promise<UsagePredictionPayload> {
    return toUsagePrediction(await this.post('usage', payload));
  }

  /**
   * Both models from the same request body.
   *
   * A half-answer is not returned: the combined screen has one result area, so
   * showing a price without a pathway would be a state the UI cannot render.
   * The caller learns which model failed through `error.details`.
   */
  async predictBoth(payload: MlRequestPayload): Promise<CombinedPredictions> {
    const [price, usage] = await Promise.allSettled([
      this.predictPrice(payload),
      this.predictUsage(payload),
    ]);

    if (price.status === 'rejected' && usage.status === 'rejected') {
      // Both halves failed: the first error already carries a precise code
      // (timeout vs. unavailable vs. invalid response).
      throw price.reason;
    }

    if (price.status === 'rejected') {
      throw this.partialFailure('price', price.reason);
    }

    if (usage.status === 'rejected') {
      throw this.partialFailure('usage', usage.reason);
    }

    return { price: price.value, usage: usage.value };
  }

  private async post(model: MlModel, payload: MlRequestPayload): Promise<unknown> {
    const url = `${this.baseUrl}${MODEL_PATHS[model]}`;

    // `AbortSignal.timeout` would be shorter, but a manual controller lets the
    // catch clause tell "we gave up waiting" apart from "the socket died".
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    let response: Awaited<ReturnType<typeof fetch>>;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (error) {
      throw timedOut ? this.timeout(model) : this.unavailable(model, this.describe(error));
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw this.unavailable(model, `the service answered HTTP ${response.status}`);
    }

    try {
      return await response.json();
    } catch {
      throw new AppException(
        ErrorCode.ML_INVALID_RESPONSE,
        'The prediction service returned a response we could not interpret.',
        502,
        [{ field: model, message: 'response body is not valid JSON' }],
      );
    }
  }

  private partialFailure(model: MlModel, reason: unknown): AppException {
    const code = reason instanceof AppException ? reason.code : ErrorCode.ML_UNAVAILABLE;
    this.logger.warn(`Combined prediction partially failed: ${model} -> ${code}`);

    return new AppException(
      ErrorCode.ML_PARTIAL_FAILURE,
      'One of the two models could not answer, so no combined result was produced.',
      502,
      [{ field: model, message: `${code}: the ${model} model did not return a usable result` }],
    );
  }

  private timeout(model: MlModel): AppException {
    this.logger.warn(`${model} prediction timed out after ${this.timeoutMs}ms`);
    return new AppException(
      ErrorCode.ML_TIMEOUT,
      'The prediction service took too long to answer. Please try again.',
      504,
      [{ field: model, message: `no answer within ${this.timeoutMs}ms` }],
    );
  }

  private unavailable(model: MlModel, reason: string): AppException {
    this.logger.warn(`${model} prediction unavailable: ${reason}`);
    return new AppException(
      ErrorCode.ML_UNAVAILABLE,
      'The prediction service is currently unavailable. Please try again later.',
      502,
      [{ field: model, message: reason }],
    );
  }

  private describe(error: unknown): string {
    if (error instanceof Error) {
      return error.message || error.name;
    }
    return 'the request could not be completed';
  }
}
