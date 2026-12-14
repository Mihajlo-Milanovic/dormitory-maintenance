export const reportCategories = [
  'plumbing',
  'electrical',
  'furniture',
  'heating',
  'other',
] as const;

export type ReportCategory = (typeof reportCategories)[number];

const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  plumbing: 'Plumbing',
  electrical: 'Electrical',
  furniture: 'Furniture',
  heating: 'Heating',
  other: 'Other',
};

export function reportCategoryLabel(reportCategory: ReportCategory | null | undefined): string {
  return reportCategory ? REPORT_CATEGORY_LABELS[reportCategory] : '';
}
