import { ForbiddenException, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { describe, expect, test } from 'vitest';
import { AppError } from './app-error.js';
import { toAppError, toValidationError } from './error.filter.js';

describe('toAppError', () => {
  test('keeps an AppError with its status and details', () => {
    const error = toAppError(new AppError('TOO_MANY_ATTEMPTS', { retryAfterSeconds: 20 }));

    expect(error.status).toBe(429);
    expect(error.body).toEqual({ code: 'TOO_MANY_ATTEMPTS', details: { retryAfterSeconds: 20 } });
  });

  test('leaves out details when there are none', () => {
    expect(new AppError('ROOM_FULL').body).toEqual({ code: 'ROOM_FULL' });
  });

  test.each([
    [new NotFoundException(), 'NOT_FOUND', 404],
    [new ForbiddenException(), 'FORBIDDEN', 403],
    [new PayloadTooLargeException(), 'VALIDATION_FAILED', 400],
    [Object.assign(new SyntaxError('bad JSON'), { statusCode: 400 }), 'VALIDATION_FAILED', 400],
    [new Error('password=secret'), 'INTERNAL_ERROR', 500],
    ['not an error', 'INTERNAL_ERROR', 500],
  ])('turns %s into %s', (exception, code, status) => {
    const error = toAppError(exception);

    expect(error.body.code).toBe(code);
    expect(error.status).toBe(status);
    expect(JSON.stringify(error.body)).not.toContain('secret');
  });
});

test('toValidationError lists each field with a code', () => {
  const error = toValidationError([
    { path: ['email'], message: 'EMAIL_INVALID' },
    { path: [{ key: 'rooms' }, 0], message: 'an English sentence' },
  ]);

  expect(error.body).toEqual({
    code: 'VALIDATION_FAILED',
    details: [
      { field: 'email', code: 'EMAIL_INVALID' },
      { field: 'rooms.0', code: 'INVALID_VALUE' },
    ],
  });
});
