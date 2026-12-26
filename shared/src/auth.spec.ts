import { expect, test } from 'vitest';
import {
  activateSchema,
  emailChangeConfirmSchema,
  emailSchema,
  enteredPasswordSchema,
  nameSchema,
  newPasswordSchema,
  passwordResetSchema,
} from './auth.js';
import type { z } from './validation.js';

function codes(schema: z.ZodType, value: unknown): string[] {
  return schema.safeParse(value).error?.issues.map((issue) => issue.message) ?? [];
}

test('an email is trimmed and saved in lower case', () => {
  expect(emailSchema.parse('  Ana@Dorm.RS ')).toBe('ana@dorm.rs');
});

test.each([
  ['', 'REQUIRED'],
  ['   ', 'REQUIRED'],
  [undefined, 'REQUIRED'],
  [null, 'INVALID_VALUE'],
  ['ana', 'EMAIL_INVALID'],
  ['ana@dorm', 'EMAIL_INVALID'],
  [`${'a'.repeat(250)}@dorm.rs`, 'TOO_LONG'],
])('the email %j gives only %s', (value, code) => {
  expect(codes(emailSchema, value)).toEqual([code]);
});

test('a new password has 8 to 128 characters', () => {
  expect(codes(newPasswordSchema, '')).toEqual(['REQUIRED']);
  expect(codes(newPasswordSchema, '1234567')).toEqual(['PASSWORD_TOO_SHORT']);
  expect(codes(newPasswordSchema, '12345678')).toEqual([]);
  expect(codes(newPasswordSchema, 'a'.repeat(128))).toEqual([]);
  expect(codes(newPasswordSchema, 'a'.repeat(129))).toEqual(['TOO_LONG']);
});

test('spaces in a password are kept', () => {
  expect(newPasswordSchema.parse(' my password ')).toBe(' my password ');
});

test('an entered password can be short', () => {
  expect(codes(enteredPasswordSchema, 'a')).toEqual([]);
  expect(codes(enteredPasswordSchema, '')).toEqual(['REQUIRED']);
  expect(codes(enteredPasswordSchema, 'a'.repeat(129))).toEqual(['TOO_LONG']);
});

test('a name cannot be blank', () => {
  expect(nameSchema.parse(' Ana ')).toBe('Ana');
  expect(codes(nameSchema, '  ')).toEqual(['REQUIRED']);
  expect(codes(nameSchema, 'a'.repeat(101))).toEqual(['TOO_LONG']);
});

test('activation accepts only the languages of the application', () => {
  const request = { token: 'x', password: '12345678', preferredLocale: 'de' };

  expect(codes(activateSchema, request)).toEqual(['INVALID_VALUE']);
});

test('the minimum length applies to a password being set, not to one being checked', () => {
  const request = { token: 'x', password: 'short' };

  expect(codes(passwordResetSchema, request)).toEqual(['PASSWORD_TOO_SHORT']);
  expect(codes(emailChangeConfirmSchema, request)).toEqual([]);
});
