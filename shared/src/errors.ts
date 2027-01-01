import type { ImportColumn } from './accounts.js';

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
  'REPORT_NOT_WAITING',
  'REPORT_CHANGED',
  'REPORT_TAKEN',
  'ACTIVE_JOB_EXISTS',
  'JANITOR_NOT_AVAILABLE',
  'SUPPLIES_OPEN',
  'TOO_MANY_ATTEMPTS',
  'TOO_MANY_REPORTS',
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

/** Codes for a file with students, in addition to the field codes. */
export const IMPORT_ERROR_CODES = [
  'COLUMN_MISSING',
  'FILE_TOO_LARGE',
  'NOT_UTF8',
  'FILE_MALFORMED',
  'FILE_EMPTY',
  'TOO_MANY_ROWS',
  'EMAIL_REPEATED',
  'EMAIL_IN_USE',
  'ROOM_NOT_FOUND',
  'ROOM_INACTIVE',
  'ROOM_FULL',
] as const;

export type ImportErrorCode = FieldErrorCode | (typeof IMPORT_ERROR_CODES)[number];

export interface ImportError {
  /** As in a spreadsheet, so the header is row 1. Null for an error of the whole file. */
  row: number | null;
  column: ImportColumn | null;
  code: ImportErrorCode;
}

/** What each code carries in `details`. Codes that are not listed here have none. */
export interface ErrorDetails {
  VALIDATION_FAILED: FieldError[];
  IMPORT_INVALID: ImportError[];
  TOO_MANY_ATTEMPTS: { retryAfterSeconds: number };
}

/** The body of every error response. */
export type ApiError = {
  [Code in ErrorCode]: Code extends keyof ErrorDetails
    ? { code: Code; details: ErrorDetails[Code] }
    : { code: Code };
}[ErrorCode];
