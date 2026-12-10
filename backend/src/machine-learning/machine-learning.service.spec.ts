import { ErrorCode } from '../common/constants/error-codes';
import { AppException } from '../common/exceptions/app.exception';
import type { AppConfig } from '../config/configuration';
import { MachineLearningService } from './machine-learning.service';
import { MlRequestPayload } from './product-to-ml.mapper';

const BASE = 'https://ml.test';

const payload: MlRequestPayload = {
  cut: ['Regular'],
  stains: 'No Stains',
  smell: 'No Smell',
  season: 'All',
  condition: 4,
  pattern: 'No Pattern',
  material: '100% Cotton',
  pilling: 5,
  size: 'M',
  holes: 'No Holes',
  colors: ['Black'],
  trend: 'Denim',
  category: 'Ladies',
  brand: 'H&M',
  type: 'Jacket',
  styleholes: false,
};

const configOf = (timeoutMs = 1_000, baseUrl = `${BASE}/`): AppConfig =>
  ({ machineLearning: { baseUrl, timeoutMs } }) as unknown as AppConfig;

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const PRICE_BODY = {
  predicted_price_range: '50-100',
  probabilities: { '100-150': 0.26, '50-100': 0.43, '<50': 0.31 },
};

const USAGE_BODY = {
  predicted_usage: 'Reuse',
  probabilities: { Export: 0.0367, Recycle: 0.06, Reuse: 0.9033 },
};

const capture = async (run: () => Promise<unknown>): Promise<AppException> => {
  try {
    await run();
  } catch (error) {
    return error as AppException;
  }
  throw new Error('expected the call to reject');
};

describe('MachineLearningService', () => {
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('posts the 16-field payload to the documented path', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(PRICE_BODY));
    const service = new MachineLearningService(configOf());

    const price = await service.predictPrice(payload);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    // A trailing slash in the configured base must not produce `//predict/price`.
    expect(url).toBe(`${BASE}/predict/price`);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual(payload);
    expect(price.priceCategory).toBe('FROM_50_TO_100');
  });

  it('uses /predict/usage for the second model', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(USAGE_BODY));
    const service = new MachineLearningService(configOf());

    const usage = await service.predictUsage(payload);

    expect((fetchSpy.mock.calls[0] as [string])[0]).toBe(`${BASE}/predict/usage`);
    expect(usage.usageOutcome).toBe('REUSE');
  });

  it('maps a non-2xx answer to ML_UNAVAILABLE', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ detail: 'Internal Server Error' }, 500));
    const service = new MachineLearningService(configOf());

    const error = await capture(() => service.predictPrice(payload));

    expect(error.code).toBe(ErrorCode.ML_UNAVAILABLE);
    expect(error.getStatus()).toBe(502);
    expect(error.details?.[0].field).toBe('price');
  });

  it('maps a transport failure to ML_UNAVAILABLE', async () => {
    fetchSpy.mockRejectedValue(new TypeError('fetch failed'));
    const service = new MachineLearningService(configOf());

    expect((await capture(() => service.predictUsage(payload))).code).toBe(
      ErrorCode.ML_UNAVAILABLE,
    );
  });

  it('maps a non-JSON success body to ML_INVALID_RESPONSE', async () => {
    fetchSpy.mockResolvedValue(new Response('<html>ok</html>', { status: 200 }));
    const service = new MachineLearningService(configOf());

    expect((await capture(() => service.predictPrice(payload))).code).toBe(
      ErrorCode.ML_INVALID_RESPONSE,
    );
  });

  it('gives up after the configured timeout', async () => {
    fetchSpy.mockImplementation(
      (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const service = new MachineLearningService(configOf(20));

    const error = await capture(() => service.predictPrice(payload));

    expect(error.code).toBe(ErrorCode.ML_TIMEOUT);
    expect(error.getStatus()).toBe(504);
  });

  it('returns both results when both models answer', async () => {
    fetchSpy.mockImplementation(async (input: Parameters<typeof fetch>[0]) =>
      String(input).endsWith('/predict/price') ? jsonResponse(PRICE_BODY) : jsonResponse(USAGE_BODY),
    );
    const service = new MachineLearningService(configOf());

    const both = await service.predictBoth(payload);

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(both.price.priceCategory).toBe('FROM_50_TO_100');
    expect(both.usage.usageOutcome).toBe('REUSE');
  });

  it('refuses to present a half-result as ML_PARTIAL_FAILURE', async () => {
    fetchSpy.mockImplementation(async (input: Parameters<typeof fetch>[0]) =>
      String(input).endsWith('/predict/price') ? jsonResponse(PRICE_BODY) : jsonResponse({}, 503),
    );
    const service = new MachineLearningService(configOf());

    const error = await capture(() => service.predictBoth(payload));

    expect(error.code).toBe(ErrorCode.ML_PARTIAL_FAILURE);
    expect(error.getStatus()).toBe(502);
    expect(error.details).toEqual([
      {
        field: 'usage',
        message: `${ErrorCode.ML_UNAVAILABLE}: the usage model did not return a usable result`,
      },
    ]);
  });

  it('propagates the precise code when both models fail', async () => {
    fetchSpy.mockRejectedValue(new TypeError('fetch failed'));
    const service = new MachineLearningService(configOf());

    expect((await capture(() => service.predictBoth(payload))).code).toBe(
      ErrorCode.ML_UNAVAILABLE,
    );
  });
});
