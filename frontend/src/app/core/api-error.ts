import { HttpErrorResponse } from '@angular/common/http';
import { ERROR_CODES, type ApiError } from '@dormitory/shared';

export interface ErrorText {
  /** Key of a text in the language files. */
  key: string;
  params: Record<string, unknown>;
}

/** Finds the text for an error, for example `{{ error.key | transloco: error.params }}`. */
export function errorText(error: unknown): ErrorText {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return { key: 'errors.OFFLINE', params: {} };
  }
  const body = apiError(error);
  if (!body) {
    return { key: 'errors.UNKNOWN', params: {} };
  }
  return {
    key: `errors.${body.code}`,
    params: body.code === 'TOO_MANY_ATTEMPTS' ? { ...body.details } : {},
  };
}

/** The error sent by the server, or undefined if the answer came from somewhere else. */
export function apiError(error: unknown): ApiError | undefined {
  if (!(error instanceof HttpErrorResponse)) {
    return undefined;
  }
  const body = error.error as Partial<ApiError> | null;
  return ERROR_CODES.some((code) => code === body?.code) ? (body as ApiError) : undefined;
}
