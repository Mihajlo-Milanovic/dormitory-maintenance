/** Codes for the whole request. The frontend has a text for each one. */
export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'LINK_INVALID',
  'IMPORT_INVALID',
  'NOT_LOGGED_IN',
  'INVALID_CREDENTIALS',
  'FORBIDDEN',
  'INVALID_ORIGIN',
  'ACCOUNT_DEACTIVATED',
  'ACCOUNT_NOT_ACTIVATED',
  'NOT_FOUND',
  'ROOM_NOT_FOUND',
  'EMAIL_IN_USE',
  'ACCOUNT_ALREADY_ACTIVATED',
  'CANNOT_DEACTIVATE_SELF',
  'ROOM_FULL',
  'ROOM_INACTIVE',
  'ROOM_OCCUPIED',
  'ROOM_NUMBER_IN_USE',
  'CAPACITY_TOO_LOW',
  'ALREADY_IN_ROOM',
  'STUDENT_DEACTIVATED',
  'TOO_MANY_ATTEMPTS',
  'INTERNAL_ERROR',
  'DATABASE_UNAVAILABLE',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

/** Codes for one field. They are the messages of the validation rules. */
export const FIELD_ERROR_CODES = [
  'REQUIRED',
  'INVALID_VALUE',
  'TOO_LONG',
  'EMAIL_INVALID',
  'PASSWORD_TOO_SHORT',
  'OUT_OF_RANGE',
] as const;

export type FieldErrorCode = (typeof FIELD_ERROR_CODES)[number];

export interface FieldError {
  field: string;
  code: FieldErrorCode;
}

/** What each code carries in `details`. Codes that are not listed here have none. */
export interface ErrorDetails {
  VALIDATION_FAILED: FieldError[];
  TOO_MANY_ATTEMPTS: { retryAfterSeconds: number };
}

/** The body of every error response. */
export type ApiError = {
  [Code in ErrorCode]: Code extends keyof ErrorDetails
    ? { code: Code; details: ErrorDetails[Code] }
    : { code: Code };
}[ErrorCode];
