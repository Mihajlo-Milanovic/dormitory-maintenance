import { expect, test } from 'vitest';
import { IdPipe } from './id.pipe.js';

const pipe = new IdPipe();

test('a UUID is accepted', () => {
  const id = '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e';

  expect(pipe.transform(id)).toBe(id);
});

test.each(['1', '', undefined, "' OR 1=1"])('%j does not exist', (value) => {
  expect(() => pipe.transform(value)).toThrow('NOT_FOUND');
});
