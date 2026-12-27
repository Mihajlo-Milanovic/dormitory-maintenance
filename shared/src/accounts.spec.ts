import { expect, test } from 'vitest';
import {
  accountQuerySchema,
  createAccountSchema,
  IMPORT_COLUMNS,
  importRowSchema,
  updateAccountSchema,
} from './accounts.js';
import { MANAGER_ROLES } from './roles.js';
import type { z } from './validation.js';

function errors(schema: z.ZodType, value: unknown): string[] {
  const issues = schema.safeParse(value).error?.issues ?? [];
  return issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
}

const person = { firstName: 'Ana', lastName: 'Ilić', email: 'ana@dorm.rs' };

test('a janitor needs at least one specialization', () => {
  const janitor = { ...person, role: 'janitor' };

  expect(errors(createAccountSchema, janitor)).toEqual(['specializations: REQUIRED']);
  expect(errors(createAccountSchema, { ...janitor, specializations: [] })).toEqual([
    'specializations: REQUIRED',
  ]);
  expect(
    createAccountSchema.parse({ ...janitor, specializations: ['heating', 'other', 'heating'] }),
  ).toMatchObject({ specializations: ['heating', 'other'] });
});

test('other roles cannot have specializations', () => {
  const porter = { ...person, role: 'porter' };

  expect(errors(createAccountSchema, porter)).toEqual([]);
  expect(errors(createAccountSchema, { ...porter, specializations: ['heating'] })).toEqual([
    'specializations: INVALID_VALUE',
  ]);
});

test('all errors of a new account are reported together', () => {
  expect(errors(createAccountSchema, { role: 'janitor' })).toEqual([
    'firstName: REQUIRED',
    'lastName: REQUIRED',
    'email: REQUIRED',
    'specializations: REQUIRED',
  ]);
  expect(errors(createAccountSchema, person)).toEqual(['role: REQUIRED']);
  expect(errors(createAccountSchema, { ...person, role: 'boss' })).toEqual(['role: INVALID_VALUE']);
});

test('a change can have any of the fields, but a sent one must be valid', () => {
  expect(updateAccountSchema.parse({ role: 'admin' })).toEqual({});
  expect(updateAccountSchema.parse({ email: ' Ana@Dorm.RS' })).toEqual({ email: 'ana@dorm.rs' });
  expect(errors(updateAccountSchema, { firstName: ' ', specializations: [] })).toEqual([
    'firstName: REQUIRED',
    'specializations: REQUIRED',
  ]);
});

test('a query is converted from text and has default values', () => {
  expect(accountQuerySchema.parse({})).toEqual({ page: 1, pageSize: 25 });
  expect(
    accountQuerySchema.parse({ page: '2', pageSize: '100', search: ' ana ', emailNotSent: 'true' }),
  ).toEqual({ page: 2, pageSize: 100, search: 'ana', emailNotSent: true });
  expect(accountQuerySchema.parse({ emailNotSent: 'false' })).toMatchObject({
    emailNotSent: false,
  });
});

test.each([
  [{ page: '0' }, 'page: OUT_OF_RANGE'],
  [{ page: 'x' }, 'page: INVALID_VALUE'],
  [{ page: '1.5' }, 'page: INVALID_VALUE'],
  [{ pageSize: '101' }, 'pageSize: OUT_OF_RANGE'],
  [{ search: ['a', 'b'] }, 'search: INVALID_VALUE'],
  [{ emailNotSent: '1' }, 'emailNotSent: INVALID_VALUE'],
  [{ status: 'new' }, 'status: INVALID_VALUE'],
])('the query %j is refused', (query, error) => {
  expect(errors(accountQuerySchema, query)).toEqual([error]);
});

test('a student needs a room, and nobody else can have one', () => {
  const roomId = '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e';
  const student = { ...person, role: 'student' };

  expect(createAccountSchema.parse({ ...student, roomId })).toMatchObject({ roomId });
  expect(errors(createAccountSchema, student)).toEqual(['roomId: REQUIRED']);
  expect(errors(createAccountSchema, { ...student, roomId: '204' })).toEqual([
    'roomId: INVALID_VALUE',
  ]);
  expect(errors(createAccountSchema, { ...person, role: 'porter', roomId })).toEqual([
    'roomId: INVALID_VALUE',
  ]);
});

test('three roles manage accounts', () => {
  expect(MANAGER_ROLES).toEqual(['janitor_supervisor', 'dorm_manager', 'admin']);
});

test('a row of an import follows the same rules as the form', () => {
  expect(IMPORT_COLUMNS).toEqual(['firstName', 'lastName', 'email', 'roomNumber']);
  expect(importRowSchema.parse({ ...person, email: ' Ana@Dorm.RS', roomNumber: ' 204a ' })).toEqual(
    { ...person, email: 'ana@dorm.rs', roomNumber: '204A' },
  );
  expect(errors(importRowSchema, { ...person, email: 'ana', roomNumber: '' })).toEqual([
    'email: EMAIL_INVALID',
    'roomNumber: REQUIRED',
  ]);
});
