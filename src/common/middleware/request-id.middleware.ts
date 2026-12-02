import type { NextFunction } from 'express';
import { randomUUID } from 'node:crypto';

import type { RequestWithId, Response } from '../types/http';

const SAFE_REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Assigns every request a correlation id, reused in logs and in error bodies.
 * An inbound `X-Request-Id` is honoured only when it matches a strict pattern,
 * so clients cannot inject arbitrary content into our logs.
 *
 * Plain Express middleware (installed in `app.setup.ts`) rather than a Nest
 * middleware class: it needs no dependencies and must run before routing.
 */
export const requestIdMiddleware = (
  request: RequestWithId,
  response: Response,
  next: NextFunction,
): void => {
  const header = request.headers['x-request-id'];
  const candidate = Array.isArray(header) ? header[0] : header;
  const requestId =
    typeof candidate === 'string' && SAFE_REQUEST_ID.test(candidate)
      ? candidate
      : randomUUID();

  request.requestId = requestId;
  response.setHeader('X-Request-Id', requestId);
  next();
};
