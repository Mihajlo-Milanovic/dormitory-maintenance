import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, submit, validateStandardSchema } from '@angular/forms/signals';
import { loginSchema } from '@dormitory/shared';
import { fieldErrorKey, formErrors } from './form-errors';

function createForm(email = 'ana@dorm.rs', password = 'password') {
  const model = signal({ email, password });
  return TestBed.runInInjectionContext(() =>
    form(model, (path) => validateStandardSchema(path, loginSchema)),
  );
}
const refused = (details: object[]) =>
  new HttpErrorResponse({ status: 400, error: { code: 'VALIDATION_FAILED', details } });

test('the rules from the shared schema give the texts of the fields', () => {
  const login = createForm('ana', '');

  expect(fieldErrorKey(login.email())).toBe('fieldErrors.EMAIL_INVALID');
  expect(fieldErrorKey(login.password())).toBe('fieldErrors.REQUIRED');
});

test('an error from the server appears next to its field until the value is changed', async () => {
  const login = createForm();
  const error = refused([{ field: 'email', code: 'TOO_LONG' }]);
  await submit(login, () => Promise.resolve(formErrors(login, error).fields));

  expect(formErrors(login, error).text).toBeUndefined();
  expect(fieldErrorKey(login.email())).toBe('fieldErrors.TOO_LONG');
  expect(login.password().valid()).toBe(true);

  login.email().value.set('marko@dorm.rs');
  expect(login.email().valid()).toBe(true);
});

test('an error for a field that is not in the form has a general text', () => {
  const error = refused([
    { field: 'email', code: 'TOO_LONG' },
    { field: 'token', code: 'REQUIRED' },
  ]);
  const { fields, text } = formErrors(createForm(), error);

  expect(fields).toHaveLength(1);
  expect(text?.key).toBe('errors.VALIDATION_FAILED');
});

test('other errors do not belong to a field', () => {
  const error = new HttpErrorResponse({ status: 401, error: { code: 'INVALID_CREDENTIALS' } });

  expect(formErrors(createForm(), error)).toEqual({
    fields: [],
    text: { key: 'errors.INVALID_CREDENTIALS', params: {} },
  });
});

test('a field inside a list is found', () => {
  const model = signal({ items: [{ name: 'Washer' }, { name: 'Pipe' }] });
  const list = TestBed.runInInjectionContext(() => form(model));
  const error = refused([{ field: 'items.1.name', code: 'TOO_LONG' }]);
  const { fields, text } = formErrors(list, error);

  expect(fields).toHaveLength(1);
  expect(fields[0]?.fieldTree).toBe(list.items[1]?.name);
  expect(text).toBeUndefined();

  const unknown = refused([{ field: 'items.5.name', code: 'TOO_LONG' }]);
  expect(formErrors(list, unknown)).toMatchObject({
    fields: [],
    text: { key: 'errors.VALIDATION_FAILED' },
  });
});
