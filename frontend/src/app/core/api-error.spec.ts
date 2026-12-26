import { HttpErrorResponse } from '@angular/common/http';
import { errorText } from './api-error';

const response = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

test('a known code has its own text', () => {
  expect(errorText(response(409, { code: 'ROOM_FULL' }))).toEqual({
    key: 'errors.ROOM_FULL',
    params: {},
  });
});

test('the number of seconds is passed to the text', () => {
  const error = { code: 'TOO_MANY_ATTEMPTS', details: { retryAfterSeconds: 20 } };

  expect(errorText(response(429, error))).toEqual({
    key: 'errors.TOO_MANY_ATTEMPTS',
    params: { retryAfterSeconds: 20 },
  });
});

test.each([
  response(418, { code: 'NEW_CODE' }),
  response(502, '<html>Bad gateway</html>'),
  response(500, null),
  new Error('something else'),
])('everything else has a general text', (error) => {
  expect(errorText(error).key).toBe('errors.UNKNOWN');
});

test('a missing connection has its own text', () => {
  expect(errorText(response(0, null)).key).toBe('errors.OFFLINE');
});
