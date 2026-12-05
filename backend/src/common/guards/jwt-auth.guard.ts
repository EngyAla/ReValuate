import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import { ErrorCode } from '../constants/error-codes';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AppException } from '../exceptions/app.exception';
import type { RequestWithUser } from '../types/http';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  iat?: number;
  exp?: number;
}

const BEARER_PATTERN = /^Bearer\s+(?<token>.+)$/i;

/**
 * Verifies the `Authorization: Bearer <jwt>` header for every route that is
 * not marked `@Public()`. Registered as a global guard so protection is the
 * default, not something a controller must remember to add.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractToken(request.headers.authorization);

    if (!token) {
      throw new AppException(
        ErrorCode.UNAUTHENTICATED,
        'Authentication is required.',
        401,
      );
    }

    try {
      const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token);
      if (!payload?.sub || !payload?.email) {
        throw new Error('Malformed access token payload');
      }
      request.user = { id: payload.sub, email: payload.email };
      return true;
    } catch {
      throw new AppException(
        ErrorCode.UNAUTHENTICATED,
        'Your session is invalid or has expired. Please sign in again.',
        401,
      );
    }
  }

  private extractToken(header: string | undefined): string | null {
    if (!header) {
      return null;
    }
    const match = BEARER_PATTERN.exec(header.trim());
    return match?.groups?.token?.trim() || null;
  }
}
