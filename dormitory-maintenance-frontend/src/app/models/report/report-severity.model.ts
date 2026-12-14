export const reportSeverities = ['Low', 'Medium', 'High', 'Critical'] as const;

export type ReportSeverity = (typeof reportSeverities)[number];

const REPORT_SEVERITY_LABELS: Record<ReportSeverity, string> = {
  Low: 'Low',
  Medium: 'Medium',
  High: 'High',
  Critical: 'Critical',
};

export function reportSeverityLabel(reportSeverity: ReportSeverity | null | undefined): string {
  return reportSeverity ? REPORT_SEVERITY_LABELS[reportSeverity] : '';
}

const REPORT_SEVERITY_WEIGHTS: Record<ReportSeverity, number> = {
  Low: 0,
  Medium: 1,
  High: 2,
  Critical: 3,
};

export function reportSeverityWeight(reportSeverity: ReportSeverity | null | undefined): number {
  return reportSeverity ? REPORT_SEVERITY_WEIGHTS[reportSeverity] : -1;
}
