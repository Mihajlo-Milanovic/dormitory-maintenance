import { expect, test } from 'vitest';
import { assignJobSchema, jobStepSchema, setEstimateSchema } from './jobs.js';

const errors = (value: unknown) =>
  (setEstimateSchema.safeParse(value).error?.issues ?? []).map(
    ({ path, message }) => `${path.join('.')}: ${message}`,
  );

test('a step needs no comment', () => {
  expect(jobStepSchema.parse({})).toEqual({ comment: null });
  expect(jobStepSchema.parse({ comment: ' Done ' })).toEqual({ comment: 'Done' });
});

test('an estimate is a whole number with a unit', () => {
  for (const value of [1, 999]) {
    expect(setEstimateSchema.parse({ value, unit: 'days' })).toEqual({
      value,
      unit: 'days',
      comment: null,
    });
  }
});

test.each([
  [{}, ['value: REQUIRED', 'unit: REQUIRED']],
  [{ value: null, unit: 'hours' }, ['value: REQUIRED']],
  [{ value: 0, unit: 'hours' }, ['value: OUT_OF_RANGE']],
  [{ value: 1000, unit: 'hours' }, ['value: OUT_OF_RANGE']],
  [{ value: 1.5, unit: 'hours' }, ['value: INVALID_VALUE']],
  [{ value: '2', unit: 'weeks' }, ['value: INVALID_VALUE', 'unit: INVALID_VALUE']],
])('the estimate %j is refused', (estimate, expected) => {
  expect(errors(estimate)).toEqual(expected);
});

test('an assignment says who had the job before', () => {
  const janitorId = '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e';
  const valid = { janitorId, currentJanitorId: null, comment: null };

  expect(
    assignJobSchema.parse({ janitorId: janitorId.toUpperCase(), currentJanitorId: null }),
  ).toEqual(valid);
  expect(assignJobSchema.safeParse({ janitorId }).error?.issues).toMatchObject([
    { path: ['currentJanitorId'], message: 'REQUIRED' },
  ]);
  for (const [value, message] of [
    ['', 'REQUIRED'],
    ['5', 'INVALID_VALUE'],
  ]) {
    expect(assignJobSchema.safeParse({ ...valid, janitorId: value }).error?.issues).toMatchObject([
      { path: ['janitorId'], message },
    ]);
  }
});
