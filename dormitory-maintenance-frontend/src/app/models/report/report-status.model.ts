export const ReportStatus = [
  'Waiting',
  'Accepted',
  'Repair in progress',
  'Waiting for supplies',
  'Finished',
  'Cancelled',
] as const;

export type ReportStatus = (typeof ReportStatus)[number];

const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  Waiting: 'Waiting',
  Accepted: 'Accepted',
  'Repair in progress': 'Repair in progress',
  'Waiting for supplies': 'Waiting for supplies',
  Finished: 'Finished',
  Cancelled: 'Cancelled',
};

export function reportStatusLabel(status: ReportStatus | null | undefined): string {
  return status ? REPORT_STATUS_LABELS[status] : '';
}
