import { HttpException, HttpStatus } from '@nestjs/common';

import { ErrorCode } from '../constants/error-codes';

/** A single field-level problem, surfaced in `error.details`. */
export interface ErrorDetail {
  field: string;
  message: string;
}

/**
 * The only exception type application code should throw.
 *
 * It carries a machine-readable `code` plus optional `details` so the global
 * filter can produce the documented error envelope without guessing.
 */
export class AppException extends HttpException {
  constructor(
    readonly code: ErrorCode,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    readonly details?: ErrorDetail[],
  ) {
    super(message, status);
  }

  static validation(details: ErrorDetail[], message = 'Request validation failed'): AppException {
    return new AppException(ErrorCode.VALIDATION_FAILED, message, HttpStatus.BAD_REQUEST, details);
  }

  static unauthenticated(message = 'Authentication is required.'): AppException {
    return new AppException(ErrorCode.UNAUTHENTICATED, message, HttpStatus.UNAUTHORIZED);
  }

  static notFound(message = 'The requested resource was not found.'): AppException {
    return new AppException(ErrorCode.NOT_FOUND, message, HttpStatus.NOT_FOUND);
  }

  static internal(): AppException {
    return new AppException(
      ErrorCode.INTERNAL_ERROR,
      'Something went wrong on our side. Please try again.',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
