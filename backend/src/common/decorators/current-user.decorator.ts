import { ExecutionContext, createParamDecorator } from '@nestjs/common';

import { AppException } from '../exceptions/app.exception';
import type { AuthenticatedUser, RequestWithUser } from '../types/http';

/**
 * Injects the authenticated user, or a single field of it:
 *
 *   `@CurrentUser() user: AuthenticatedUser`
 *   `@CurrentUser('id') userId: string`
 */
export const CurrentUser = createParamDecorator(
  (field: keyof AuthenticatedUser | undefined, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      // Defensive: a route without `@Public()` always runs the guard first.
      throw AppException.unauthenticated();
    }

    return field ? user[field] : user;
  },
);
