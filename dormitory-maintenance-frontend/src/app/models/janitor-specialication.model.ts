import { UserRole } from '@models/user/user-role.model';

export const JanitorSpecializations = [
  'plumbing',
  'electrical',
  'furniture',
  'heating',
  'other',
] as const;

export type JanitorSpecialization = (typeof JanitorSpecializations)[number];

const JANITOR_SPECIALIZATION_LABELS: Record<JanitorSpecialization, string> = {
  plumbing: 'Plumbing',
  electrical: 'Electrical',
  furniture: 'Furniture',
  heating: 'Heating',
  other: 'Other',
};

export function specializationLabel(
  specialization: JanitorSpecialization | null | undefined,
): string {
  return specialization ? JANITOR_SPECIALIZATION_LABELS[specialization] : '';
}
