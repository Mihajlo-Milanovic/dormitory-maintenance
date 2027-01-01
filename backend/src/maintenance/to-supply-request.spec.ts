import { expect, test } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { toSupplyRequestInList } from './to-supply-request.js';

test('only what the page shows is sent, quantities are numbers, and a day has no time', () => {
  const at = new Date('2027-01-01T10:00:00Z');
  const maintenanceReport = {
    id: 'tap',
    title: 'Tap',
    location: 'Room 204',
    severity: 'low' as const,
    status: 'waiting_for_supplies' as const,
  };
  const janitor = { firstName: 'Dragan', lastName: 'Domarić' };
  const row = {
    id: 'request',
    maintenanceReportId: 'tap',
    maintenanceReport,
    janitorId: 'dragan',
    janitor,
    note: null,
    status: 'ordered' as const,
    expectedAt: new Date('2027-01-05T00:00:00Z'),
    rejectionReason: null,
    createdAt: at,
    updatedAt: at,
    items: [{ name: 'Pipe', quantity: new Prisma.Decimal('2.50'), unit: 'm' }],
  };

  expect(toSupplyRequestInList(row)).toEqual({
    id: 'request',
    status: 'ordered',
    note: null,
    expectedAt: '2027-01-05',
    rejectionReason: null,
    createdAt: '2027-01-01T10:00:00.000Z',
    janitor,
    items: [{ name: 'Pipe', quantity: 2.5, unit: 'm' }],
    report: maintenanceReport,
  });
});
