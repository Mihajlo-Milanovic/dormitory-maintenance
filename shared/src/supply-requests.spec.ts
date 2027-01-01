import { expect, test } from 'vitest';
import {
  orderSuppliesSchema,
  rejectSuppliesSchema,
  requestSuppliesSchema,
} from './supply-requests.js';

const item = { name: 'Washer', quantity: 2, unit: 'pcs' };
const errors = (change: object) =>
  requestSuppliesSchema
    .safeParse({ items: [{ ...item, ...change }] })
    .error?.issues.map(({ path, message }) => `${path.join('.')}: ${message}`);

test('spaces are removed, and an empty unit or note is the same as none', () => {
  const items = [{ name: ' Washer ', quantity: 0.25, unit: ' ' }];

  expect(requestSuppliesSchema.parse({ items, note: ' ' })).toEqual({
    items: [{ name: 'Washer', quantity: 0.25, unit: null }],
    note: null,
  });
});

test.each([
  [{ name: ' ' }, 'items.0.name: REQUIRED'],
  [{ name: 'a'.repeat(101) }, 'items.0.name: TOO_LONG'],
  [{ quantity: null }, 'items.0.quantity: REQUIRED'],
  [{ quantity: '2' }, 'items.0.quantity: INVALID_VALUE'],
  [{ quantity: 0 }, 'items.0.quantity: OUT_OF_RANGE'],
  [{ quantity: 10_000 }, 'items.0.quantity: OUT_OF_RANGE'],
  [{ quantity: 1.005 }, 'items.0.quantity: INVALID_VALUE'],
  [{ unit: 'a'.repeat(21) }, 'items.0.unit: TOO_LONG'],
])('%o is refused', (change, error) => {
  expect(errors(change)).toEqual([error]);
});

test.each([0.01, 0.07, 1.1, 1234.56, 9999])('the quantity %f is accepted', (quantity) => {
  expect(errors({ quantity })).toBeUndefined();
});

test('there are 1 to 20 items', () => {
  const valid = (count: number) =>
    requestSuppliesSchema.safeParse({ items: Array(count).fill(item) }).success;

  expect([0, 1, 20, 21].map(valid)).toEqual([false, true, true, false]);
});

test('an order needs a day, and a rejection needs a reason', () => {
  const messages = (result: { error?: { issues: { message: string }[] } }) =>
    result.error?.issues.map(({ message }) => message);

  expect(orderSuppliesSchema.parse({ expectedAt: '2027-02-28' })).toBeTruthy();
  expect(messages(orderSuppliesSchema.safeParse({ expectedAt: '' }))).toEqual(['REQUIRED']);
  for (const expectedAt of ['2027-02-30', '28.2.2027', '2027-02-28T10:00:00Z']) {
    expect(messages(orderSuppliesSchema.safeParse({ expectedAt }))).toEqual(['INVALID_VALUE']);
  }
  expect(messages(rejectSuppliesSchema.safeParse({ reason: ' ' }))).toEqual(['REQUIRED']);
});
