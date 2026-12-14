export const reportStatuses = [
  'Waiting',
  'Accepted',
  'Repair in progress',
  'Waiting for supplies',
  'Finished',
  'Cancelled',
] as const;

export type ReportStatus = (typeof reportStatuses)[number];

const REPORT_STATUS_LABELS: Record<ReportStatus, { display: string; weight: number }> = {
  Waiting: { display: 'Waiting', weight: 0 },
  Accepted: { display: 'Accepted', weight: 1 },
  'Repair in progress': { display: 'Repair in progress', weight: 2 },
  'Waiting for supplies': { display: 'Waiting for supplies', weight: 3 },
  Finished: { display: 'Finished', weight: 4 },
  Cancelled: { display: 'Cancelled', weight: -1 },
};

export function reportStatusLabel(status: ReportStatus | null | undefined): string {
  return status ? REPORT_STATUS_LABELS[status].display : '';
}

export function reportStatusWeight(status: ReportStatus | null | undefined): number {
  return status ? REPORT_STATUS_LABELS[status].weight : Number.NEGATIVE_INFINITY;
}
