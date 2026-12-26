import type { ExecutionContext } from '@nestjs/common';
import { expect, test } from 'vitest';
import { OriginGuard } from './origin.guard.js';

const guard = new OriginGuard({ APP_URL: 'https://dorm.example' });

function check(method: string, origin?: string): boolean {
  const request = { method, headers: { origin } };
  return guard.canActivate({
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext);
}

test.each(['GET', 'HEAD', 'OPTIONS'])('does not check %s', (method) => {
  expect(check(method, 'https://other.example')).toBe(true);
  expect(check(method)).toBe(true);
});

test.each(['POST', 'PATCH', 'PUT', 'DELETE'])('checks %s', (method) => {
  expect(check(method, 'https://dorm.example')).toBe(true);
  expect(() => check(method, 'https://other.example')).toThrow('INVALID_ORIGIN');
  expect(() => check(method, 'https://dorm.example.other.example')).toThrow('INVALID_ORIGIN');
  expect(() => check(method, 'null')).toThrow('INVALID_ORIGIN');
  expect(() => check(method)).toThrow('INVALID_ORIGIN');
});
