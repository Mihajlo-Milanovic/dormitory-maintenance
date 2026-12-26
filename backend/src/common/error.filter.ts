import { toFieldErrorCode, type FieldError } from '@dormitory/shared';
import { Catch, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { AppError } from './app-error.js';

/** Turns every error into `{ code, details? }`. */
@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const error = toAppError(exception);

    if (error.status === 500) {
      this.logger.error(exception instanceof Error ? exception.stack : exception);
    }
    if (response.headersSent) {
      response.end();
      return;
    }
    response.status(error.status).json(error.body);
  }
}

export function toAppError(exception: unknown): AppError {
  if (exception instanceof AppError) {
    return exception as AppError;
  }
  // Errors made by NestJS and Express, such as an unknown address or a body that is not JSON.
  switch (clientErrorStatus(exception)) {
    case undefined:
      return new AppError('INTERNAL_ERROR');
    case 401:
      return new AppError('NOT_LOGGED_IN');
    case 403:
      return new AppError('FORBIDDEN');
    case 404:
      return new AppError('NOT_FOUND');
    default:
      return new AppError('VALIDATION_FAILED', []);
  }
}

function clientErrorStatus(exception: unknown): number | undefined {
  if (!(exception instanceof Error)) {
    return undefined;
  }
  // HttpException of NestJS has getStatus(), errors of Express have statusCode.
  const { getStatus, statusCode } = exception as {
    getStatus?: () => number;
    statusCode?: number;
  } & Error;
  const status = typeof getStatus === 'function' ? getStatus.call(exception) : statusCode;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined;
}

interface ValidationIssue {
  message: string;
  path?: readonly (PropertyKey | { key: PropertyKey })[] | undefined;
}

export function toValidationError(issues: readonly ValidationIssue[]): AppError {
  const details = issues.map(({ message, path = [] }): FieldError => ({
    field: path.map((part) => String(typeof part === 'object' ? part.key : part)).join('.'),
    code: toFieldErrorCode(message),
  }));
  return new AppError('VALIDATION_FAILED', details);
}
