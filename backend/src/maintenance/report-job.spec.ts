import { REPORT_STATUSES } from '@dormitory/shared';
import { expect, test } from 'vitest';
import { jobOf } from './report-job.js';

test('a waiting or cancelled report belongs to nobody', () => {
  const withJob = REPORT_STATUSES.filter((status) => jobOf({ status, jobs: ['job'] }) === 'job');

  expect(withJob).toEqual([
    'accepted',
    'in_progress',
    'paused',
    'waiting_for_supplies',
    'finished',
  ]);
});

test('a report without jobs has none', () => {
  expect(jobOf({ status: 'accepted', jobs: [] })).toBeNull();
});
