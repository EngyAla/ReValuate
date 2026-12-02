import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Opts a route out of the globally installed `JwtAuthGuard`.
 *
 * The guard is fail-closed on purpose: a new controller is protected unless it
 * explicitly declares `@Public()`.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
