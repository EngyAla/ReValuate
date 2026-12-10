import { ArgumentsHost, BadRequestException, HttpStatus } from '@nestjs/common';

import { ErrorCode } from '../constants/error-codes';
import { AppException } from '../exceptions/app.exception';
import type { RequestWithId, Response } from '../types/http';
import { AllExceptionsFilter } from './all-exceptions.filter';

interface Harness {
  host: ArgumentsHost;
  status: jest.Mock;
  json: jest.Mock;
}

const createHarness = (requestId = 'req-123'): Harness => {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const response = { status } as unknown as Response;
  const request = {
    requestId,
    method: 'POST',
    originalUrl: '/api/v1/auth/login',
  } as unknown as RequestWithId;

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
      getNext: () => undefined,
    }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
};

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();

  it('renders an AppException with its code, message and details', () => {
    const harness = createHarness();

    filter.catch(
      new AppException(ErrorCode.EMAIL_ALREADY_REGISTERED, 'Already used.', HttpStatus.CONFLICT),
      harness.host,
    );

    expect(harness.status).toHaveBeenCalledWith(409);
    expect(harness.json).toHaveBeenCalledWith({
      error: {
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Already used.',
        requestId: 'req-123',
      },
    });
  });

  it('maps validation arrays to VALIDATION_FAILED with field details', () => {
    const harness = createHarness();

    filter.catch(
      new BadRequestException({
        message: ['email must be an email', 'password must be longer than 8 characters'],
        error: 'Bad Request',
        statusCode: 400,
      }),
      harness.host,
    );

    expect(harness.status).toHaveBeenCalledWith(400);
    expect(harness.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed.',
        details: [
          { field: 'email', message: 'email must be an email' },
          { field: 'password', message: 'password must be longer than 8 characters' },
        ],
        requestId: 'req-123',
      },
    });
  });

  it('names the nested attribute instead of the validation path', () => {
    const harness = createHarness();

    filter.catch(
      new BadRequestException({
        message: [
          'payload.material must be one of the values returned by GET /catalog/options',
          'payload.property ownerId should not exist',
        ],
        error: 'Bad Request',
        statusCode: 400,
      }),
      harness.host,
    );

    expect(harness.json).toHaveBeenCalledWith({
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Request validation failed.',
        details: [
          {
            field: 'material',
            message: 'payload.material must be one of the values returned by GET /catalog/options',
          },
          { field: 'ownerId', message: 'payload.property ownerId should not exist' },
        ],
        requestId: 'req-123',
      },
    });
  });

  it('turns multer size errors into 413 FILE_TOO_LARGE', () => {
    const harness = createHarness();
    const multerError = Object.assign(new Error('File too large'), { code: 'LIMIT_FILE_SIZE' });

    filter.catch(multerError, harness.host);

    expect(harness.status).toHaveBeenCalledWith(413);
    expect(harness.json).toHaveBeenCalledWith({
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'The uploaded file exceeds the maximum allowed size.',
        requestId: 'req-123',
      },
    });
  });

  it('hides unexpected errors behind a generic 500', () => {
    const harness = createHarness();

    filter.catch(new Error('connect ECONNREFUSED 10.0.0.5:5432'), harness.host);

    const payload = harness.json.mock.calls[0][0] as { error: Record<string, unknown> };
    expect(harness.status).toHaveBeenCalledWith(500);
    expect(payload.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(payload)).not.toContain('ECONNREFUSED');
    expect(JSON.stringify(payload)).not.toContain('10.0.0.5');
  });

  it('falls back to "unknown" when no request id was assigned', () => {
    const harness = createHarness(undefined as unknown as string);
    (harness.host.switchToHttp().getRequest() as RequestWithId).requestId = undefined;

    filter.catch(AppException.notFound('Missing.'), harness.host);

    expect(harness.json).toHaveBeenCalledWith({
      error: { code: 'NOT_FOUND', message: 'Missing.', requestId: 'unknown' },
    });
  });
});
