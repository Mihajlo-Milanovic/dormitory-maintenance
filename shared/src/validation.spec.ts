import { expect, test } from 'vitest';
import { toFieldErrorCode, z } from './validation.js';

const schema = z.object({
  name: z.string().max(3, 'TOO_LONG'),
  locale: z.enum(['en', 'sr']),
});

function messages(value: unknown): Record<string, string> {
  const issues = schema.safeParse(value).error?.issues ?? [];
  return Object.fromEntries(issues.map((issue) => [issue.path.join('.'), issue.message]));
}

test('a missing value is REQUIRED', () => {
  expect(messages({})).toEqual({ name: 'REQUIRED', locale: 'REQUIRED' });
});

test('a wrong type or value is INVALID_VALUE', () => {
  expect(messages({ name: 5, locale: 'de' })).toEqual({
    name: 'INVALID_VALUE',
    locale: 'INVALID_VALUE',
  });
});

test('a rule with its own code keeps it', () => {
  expect(messages({ name: 'long', locale: 'en' })).toEqual({ name: 'TOO_LONG' });
});

test('an unknown message becomes INVALID_VALUE', () => {
  expect(toFieldErrorCode('TOO_LONG')).toBe('TOO_LONG');
  expect(toFieldErrorCode('Something in English')).toBe('INVALID_VALUE');
});
