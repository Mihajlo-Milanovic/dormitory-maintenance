import { expect, test } from 'vitest';
import {
  changeSeveritySchema,
  commentSchema,
  createReportSchema,
  reportQuerySchema,
  updateReportSchema,
} from './reports.js';
import type { z } from './validation.js';

function errors(schema: z.ZodType, value: unknown): string[] {
  const issues = schema.safeParse(value).error?.issues ?? [];
  return issues.map(({ path, message }) => `${path.join('.')}: ${message}`);
}

const report = {
  category: 'plumbing',
  title: 'Tap',
  description: 'It leaks.',
  location: 'Room 204',
  severity: 'low',
};

test('spaces around the texts are removed, and lines of the description stay', () => {
  expect(
    createReportSchema.parse({ ...report, title: ' Tap ', description: ' It leaks.\nA lot. ' }),
  ).toEqual({ ...report, description: 'It leaks.\nA lot.' });
});

test('all errors of a new report are reported together', () => {
  expect(errors(createReportSchema, { title: ' ', severity: 'huge' })).toEqual([
    'category: REQUIRED',
    'title: REQUIRED',
    'description: REQUIRED',
    'location: REQUIRED',
    'severity: INVALID_VALUE',
  ]);
});

test.each([
  ['title', 100],
  ['description', 2000],
  ['location', 200],
])('%s can have %i characters', (field, length) => {
  const withLength = (count: number) => ({ ...report, [field]: 'a'.repeat(count) });

  expect(errors(createReportSchema, withLength(length))).toEqual([]);
  expect(errors(createReportSchema, withLength(length + 1))).toEqual([`${field}: TOO_LONG`]);
});

test('a change can have any of the fields, but a sent one must be valid', () => {
  expect(updateReportSchema.parse({ status: 'finished' })).toEqual({});
  expect(errors(updateReportSchema, { title: '' })).toEqual(['title: REQUIRED']);
});

test('an empty comment is the same as none', () => {
  for (const comment of [undefined, null, '', '  ']) {
    expect(commentSchema.parse(comment)).toBeNull();
  }
  expect(changeSeveritySchema.parse({ severity: 'high' })).toEqual({
    severity: 'high',
    comment: null,
  });
  expect(commentSchema.parse(' Too late ')).toBe('Too late');
  expect(errors(commentSchema, 'a'.repeat(500))).toEqual([]);
  expect(errors(commentSchema, 'a'.repeat(501))).toEqual([': TOO_LONG']);
});

test('a query names the view and can have several statuses', () => {
  expect(reportQuerySchema.parse({ view: 'own' })).toEqual({ view: 'own', page: 1, pageSize: 25 });
  expect(reportQuerySchema.parse({ view: 'all', status: 'waiting,in_progress' })).toMatchObject({
    status: ['waiting', 'in_progress'],
  });
});

test('a janitor has three views', () => {
  for (const view of ['waiting', 'current', 'earlier']) {
    expect(reportQuerySchema.parse({ view })).toMatchObject({ view });
  }
});

test.each([
  [{}, 'view: REQUIRED'],
  [{ view: 'other' }, 'view: INVALID_VALUE'],
  [{ view: 'all', status: 'waiting,new' }, 'status.1: INVALID_VALUE'],
  [{ view: 'all', status: '' }, 'status.0: INVALID_VALUE'],
  [{ view: 'all', category: 'x' }, 'category: INVALID_VALUE'],
])('the query %j is refused', (query, error) => {
  expect(errors(reportQuerySchema, query)).toEqual([error]);
});
