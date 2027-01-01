import type {
  AvailableJanitor,
  Report,
  ReportDetails,
  ReportEvent,
  SupplyRequest,
  SupplyRequestInList,
} from '@dormitory/shared';

const ana = { firstName: 'Ana', lastName: 'Ilić' };

export const testReport: Report = {
  id: '20',
  title: 'Leaking tap',
  category: 'plumbing',
  severity: 'medium',
  status: 'waiting',
  location: 'Room 204',
  createdAt: '2026-12-28T10:00:00.000Z',
  reporter: ana,
  janitor: null,
  estimate: null,
};

export const testAvailableJanitor: AvailableJanitor = {
  id: '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3f',
  firstName: 'Mira',
  lastName: 'Mirić',
  unfinishedJobs: 0,
  hasActiveJob: false,
};

export const testEvent: ReportEvent = {
  id: '30',
  type: 'report_created',
  at: '2026-12-28T10:00:00.000Z',
  comment: null,
  actor: ana,
  fromStatus: null,
  toStatus: null,
  fromSeverity: null,
  toSeverity: null,
  fromCategory: null,
  toCategory: null,
  janitor: null,
  estimate: null,
  supplyStatus: null,
  expectedAt: null,
  pauseReason: null,
};

export const testSupplyRequest: SupplyRequest = {
  id: '50',
  status: 'requested',
  note: 'The blue one',
  expectedAt: null,
  rejectionReason: null,
  createdAt: '2026-12-29T10:00:00.000Z',
  janitor: { firstName: 'Dragan', lastName: 'Domarić' },
  items: [
    { name: 'Pipe', quantity: 1.5, unit: 'm' },
    { name: 'Washer', quantity: 2, unit: null },
  ],
};

export const testSupplyRequestInList: SupplyRequestInList = {
  ...testSupplyRequest,
  report: {
    id: '20',
    title: 'Leaking tap',
    location: 'Room 204',
    severity: 'medium',
    status: 'waiting_for_supplies',
  },
};

/** As its reporter sees it. */
export const testReportDetails: ReportDetails = {
  ...testReport,
  description: 'The tap does not close.\nIt drips all night.',
  events: [testEvent],
  supplyRequests: [],
  actions: ['edit', 'cancel'],
};

/** As the janitor who is working on it sees it. */
export const testJob: ReportDetails = {
  ...testReportDetails,
  status: 'in_progress',
  janitor: { id: '5', firstName: 'Dragan', lastName: 'Domarić' },
  estimate: { value: 3, unit: 'hours' },
  actions: ['finish', 'estimate'],
};
