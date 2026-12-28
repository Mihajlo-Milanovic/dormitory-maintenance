import { REPORT_STATUSES, SEVERITIES } from '@dormitory/shared';
import { expect, test } from 'vitest';
import { MaintenanceReportStatus, Severity } from '../generated/prisma/enums.js';

// The build compares only the values. The database also sorts by these two lists.
test('statuses and severities have the same order as in the database', () => {
  expect(Object.values(MaintenanceReportStatus)).toEqual(REPORT_STATUSES);
  expect(Object.values(Severity)).toEqual(SEVERITIES);
});
