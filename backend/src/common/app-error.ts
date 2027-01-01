import type { ApiError, ErrorCode, ErrorDetails } from '@dormitory/shared';

export const ERROR_STATUS: Readonly<Record<ErrorCode, number>> = {
  VALIDATION_FAILED: 400,
  LINK_INVALID: 400,
  IMPORT_INVALID: 400,
  NOT_LOGGED_IN: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  INVALID_ORIGIN: 403,
  ACCOUNT_DEACTIVATED: 403,
  ACCOUNT_NOT_ACTIVATED: 403,
  NOT_FOUND: 404,
  ROOM_NOT_FOUND: 404,
  EMAIL_IN_USE: 409,
  ACCOUNT_ALREADY_ACTIVATED: 409,
  CANNOT_DEACTIVATE_SELF: 409,
  ROOM_FULL: 409,
  ROOM_INACTIVE: 409,
  ROOM_OCCUPIED: 409,
  ROOM_NUMBER_IN_USE: 409,
  CAPACITY_TOO_LOW: 409,
  ALREADY_IN_ROOM: 409,
  STUDENT_DEACTIVATED: 409,
  REPORT_NOT_WAITING: 409,
  REPORT_CHANGED: 409,
  REPORT_TAKEN: 409,
  ACTIVE_JOB_EXISTS: 409,
  JANITOR_NOT_AVAILABLE: 409,
  SUPPLIES_OPEN: 409,
  TOO_MANY_ATTEMPTS: 429,
  TOO_MANY_REPORTS: 429,
  INTERNAL_ERROR: 500,
  DATABASE_UNAVAILABLE: 503,
};

type Details<Code extends ErrorCode> = Code extends keyof ErrorDetails ? [ErrorDetails[Code]] : [];

/** An error that is sent to the browser as `{ code, details? }`. */
export class AppError<Code extends ErrorCode = ErrorCode> extends Error {
  readonly body: ApiError;

  constructor(
    readonly code: Code,
    ...[details]: Details<Code>
  ) {
    super(code);
    this.name = 'AppError';
    this.body = (details === undefined ? { code } : { code, details }) as ApiError;
  }

  get status(): number {
    return ERROR_STATUS[this.code];
  }
}
