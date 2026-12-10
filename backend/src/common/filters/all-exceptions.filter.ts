import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';

import { ErrorCode } from '../constants/error-codes';
import { AppException, ErrorDetail } from '../exceptions/app.exception';
import type { RequestWithId, Response } from '../types/http';

interface NormalizedError {
  status: HttpStatus | number;
  code: ErrorCode;
  message: string;
  details?: ErrorDetail[];
}

/**
 * Translates every failure into the documented error envelope:
 *
 *   { "error": { "code", "message", "details?", "requestId" } }
 *
 * Stack traces, SQL, driver payloads and third-party responses never reach the
 * client; anything above 500 is logged with the request id instead.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithId>();
    const requestId = request.requestId ?? 'unknown';

    const normalized = this.normalize(exception);

    if (normalized.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `[${requestId}] ${request.method} ${request.originalUrl} -> ${normalized.status} ${normalized.code}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: Record<string, unknown> = {
      code: normalized.code,
      message: normalized.message,
      requestId,
    };
    if (normalized.details?.length) {
      body.details = normalized.details;
    }

    response.status(normalized.status).json({ error: body });
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof AppException) {
      return {
        status: exception.getStatus(),
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    if (exception instanceof HttpException) {
      return this.normalizeHttpException(exception);
    }

    if (this.isUploadLimitError(exception)) {
      return {
        status: HttpStatus.PAYLOAD_TOO_LARGE,
        code: ErrorCode.FILE_TOO_LARGE,
        message: 'The uploaded file exceeds the maximum allowed size.',
      };
    }

    if (this.isFileCountError(exception)) {
      return {
        status: HttpStatus.BAD_REQUEST,
        code: ErrorCode.BAD_REQUEST,
        message: 'Too many files or form fields were sent.',
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.INTERNAL_ERROR,
      message: 'Something went wrong on our side. Please try again.',
    };
  }

  private normalizeHttpException(exception: HttpException): NormalizedError {
    const status = exception.getStatus();
    const payload = exception.getResponse();

    if (typeof payload === 'object' && payload !== null) {
      const body = payload as Record<string, unknown>;
      const rawMessage = body.message;

      if (Array.isArray(rawMessage)) {
        return {
          status: HttpStatus.BAD_REQUEST,
          code: ErrorCode.VALIDATION_FAILED,
          message: 'Request validation failed.',
          details: rawMessage.map((entry) => this.toDetail(String(entry))),
        };
      }

      if (typeof rawMessage === 'string' && rawMessage.length > 0) {
        return { status, code: this.codeForStatus(status), message: rawMessage };
      }
    } else if (typeof payload === 'string' && payload.length > 0) {
      return { status, code: this.codeForStatus(status), message: payload };
    }

    return { status, code: this.codeForStatus(status), message: this.defaultMessage(status) };
  }

  private codeForStatus(status: number): ErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ErrorCode.BAD_REQUEST;
      case HttpStatus.UNAUTHORIZED:
        return ErrorCode.UNAUTHENTICATED;
      case HttpStatus.FORBIDDEN:
        return ErrorCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ErrorCode.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return ErrorCode.CONFLICT;
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return ErrorCode.FILE_TOO_LARGE;
      case HttpStatus.UNSUPPORTED_MEDIA_TYPE:
        return ErrorCode.UNSUPPORTED_MEDIA_TYPE;
      case HttpStatus.TOO_MANY_REQUESTS:
        return ErrorCode.RATE_LIMITED;
      case HttpStatus.SERVICE_UNAVAILABLE:
        return ErrorCode.SERVICE_UNAVAILABLE;
      default:
        return status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.BAD_REQUEST;
    }
  }

  private defaultMessage(status: number): string {
    switch (status) {
      case HttpStatus.UNAUTHORIZED:
        return 'Authentication is required.';
      case HttpStatus.FORBIDDEN:
        return 'You are not allowed to perform this action.';
      case HttpStatus.NOT_FOUND:
        return 'The requested resource was not found.';
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return 'The uploaded file exceeds the maximum allowed size.';
      case HttpStatus.UNSUPPORTED_MEDIA_TYPE:
        return 'The uploaded file type is not supported.';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'Too many requests. Please try again later.';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'This service is temporarily unavailable.';
      default:
        return status >= 500
          ? 'Something went wrong on our side. Please try again.'
          : 'The request could not be processed.';
    }
  }

  /** "city must be shorter than..." -> { field: "city", message: "..." } */
  private toDetail(message: string): ErrorDetail {
    return { field: this.extractField(message), message };
  }

  private extractField(message: string): string {
    // Whitelist rejections read "property admin should not exist", optionally
    // behind a validation path: "payload.property admin should not exist".
    const whitelist = /(?:^|[\s.])property\s+(\S+)\s+should not exist$/i.exec(message);
    if (whitelist) {
      return whitelist[1];
    }

    const [firstToken] = message.split(' ');
    if (!firstToken) {
      return 'body';
    }

    // Nested DTOs are reported as "payload.material must be ..."; the client
    // knows the attribute as "material".
    const field = firstToken.includes('.')
      ? firstToken.slice(firstToken.lastIndexOf('.') + 1)
      : firstToken;

    return /^[A-Za-z_][\w.[\]]*$/.test(field) ? field : 'body';
  }

  private isUploadLimitError(exception: unknown): boolean {
    return (
      typeof exception === 'object' &&
      exception !== null &&
      (exception as { code?: unknown }).code === 'LIMIT_FILE_SIZE'
    );
  }

  /** Multer's transport-level ceilings: too many parts, or an unexpected field. */
  private isFileCountError(exception: unknown): boolean {
    if (typeof exception !== 'object' || exception === null) {
      return false;
    }

    const code = (exception as { code?: unknown }).code;
    return (
      code === 'LIMIT_FILE_COUNT' ||
      code === 'LIMIT_UNEXPECTED_FILE' ||
      code === 'LIMIT_FIELD_COUNT' ||
      code === 'LIMIT_FIELD_VALUE'
    );
  }
}
