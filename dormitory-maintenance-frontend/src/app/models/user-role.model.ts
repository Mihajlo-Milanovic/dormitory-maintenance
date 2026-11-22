export type UserRole = 'student' | 'janitor' | 'admin';

/**
 * Code and API values are always `student`, `janitor`, `admin`.
 * The UI shows the human-friendly label "Administrator" for `admin`.
 */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  student: 'Student',
  janitor: 'Janitor',
  admin: 'Administrator',
};

export function roleLabel(role: UserRole | null | undefined): string {
  return role ? USER_ROLE_LABELS[role] : '';
}
