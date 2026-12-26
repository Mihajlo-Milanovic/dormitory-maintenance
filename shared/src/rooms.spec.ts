import { expect, test } from 'vitest';
import { createRoomSchema, roomIdSchema, roomNumberSchema, updateRoomSchema } from './rooms.js';
import type { z } from './validation.js';

function errors(schema: z.ZodType, value: unknown): string[] {
  const issues = schema.safeParse(value).error?.issues ?? [];
  return issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
}

const room = { number: '204', floor: 2, capacity: 3 };

test('a room number is trimmed and saved in upper case', () => {
  expect(roomNumberSchema.parse(' 204a ')).toBe('204A');
  expect(errors(roomNumberSchema, '  ')).toEqual([': REQUIRED']);
  expect(errors(roomNumberSchema, '12345678901')).toEqual([': TOO_LONG']);
});

test.each([
  [{ floor: -5, capacity: 1 }, []],
  [{ floor: 50, capacity: 20 }, []],
  [{ floor: -6, capacity: 0 }, ['floor: OUT_OF_RANGE', 'capacity: OUT_OF_RANGE']],
  [{ floor: 51, capacity: 21 }, ['floor: OUT_OF_RANGE', 'capacity: OUT_OF_RANGE']],
  [{ floor: null, capacity: undefined }, ['floor: REQUIRED', 'capacity: REQUIRED']],
  [{ floor: '2', capacity: 1.5 }, ['floor: INVALID_VALUE', 'capacity: INVALID_VALUE']],
])('%j gives %j', (change, expected) => {
  expect(errors(createRoomSchema, { ...room, ...change })).toEqual(expected);
});

test('a change can have any of the fields', () => {
  expect(updateRoomSchema.parse({ active: false })).toEqual({ active: false });
  expect(errors(updateRoomSchema, { active: 'no', capacity: 0 })).toEqual([
    'capacity: OUT_OF_RANGE',
    'active: INVALID_VALUE',
  ]);
});

test('an id has one form', () => {
  const id = '0B8F6A52-6A3C-4E0C-9A5E-3F0F5B1C2D3E';

  expect(roomIdSchema.parse(id)).toBe(id.toLowerCase());
  expect(errors(roomIdSchema, '204')).toEqual([': INVALID_VALUE']);
});
