import { expect, test } from 'vitest';
import { PAGE_SIZE_MAX } from './limits.js';
import { pagingSchema } from './paging.js';

const errors = (query: object) =>
  pagingSchema
    .safeParse(query)
    .error?.issues.map(({ path, message }) => `${path.join('.')}: ${message}`);

test('numbers are converted from text and have default values', () => {
  expect(pagingSchema.parse({})).toEqual({ page: 1, pageSize: 25 });
  expect(pagingSchema.parse({ page: '2', pageSize: `${PAGE_SIZE_MAX}` })).toEqual({
    page: 2,
    pageSize: 100,
  });
});

test.each([
  [{ page: '0' }, 'page: OUT_OF_RANGE'],
  [{ page: 'x' }, 'page: INVALID_VALUE'],
  [{ page: '1.5' }, 'page: INVALID_VALUE'],
  [{ pageSize: '0' }, 'pageSize: OUT_OF_RANGE'],
  [{ pageSize: '101' }, 'pageSize: OUT_OF_RANGE'],
])('the query %j is refused', (query, error) => {
  expect(errors(query)).toEqual([error]);
});
