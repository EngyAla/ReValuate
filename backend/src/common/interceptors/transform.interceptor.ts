import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

/**
 * Wraps successful payloads in the documented envelope.
 *
 * - `undefined` / `null` are left untouched so `204 No Content` stays empty.
 * - A payload that already contains `meta` (paginated collections) is passed
 *   through, because the service has built the full envelope itself.
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, unknown> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): Observable<unknown> {
    return next.handle().pipe(
      map((payload) => {
        if (payload === undefined || payload === null) {
          return payload;
        }
        if (typeof payload === 'object' && 'data' in payload && 'meta' in payload) {
          return payload;
        }
        return { data: payload };
      }),
    );
  }
}
