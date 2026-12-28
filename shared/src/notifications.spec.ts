import { expect, test } from 'vitest';
import { readAllSchema } from './notifications.js';

test('the time is in the form in which the server sends it', () => {
  const until = new Date('2026-12-28T10:00:00.123Z').toISOString();

  expect(readAllSchema.parse({ until })).toEqual({ until });
});

test.each([
  [{}, 'REQUIRED'],
  [{ until: null }, 'INVALID_VALUE'],
  [{ until: 'yesterday' }, 'INVALID_VALUE'],
  [{ until: '2026-12-28' }, 'INVALID_VALUE'],
  [{ until: '2026-02-30T10:00:00Z' }, 'INVALID_VALUE'],
])('%j is refused', (body, code) => {
  expect(readAllSchema.safeParse(body).error?.issues.map(({ message }) => message)).toEqual([code]);
});
