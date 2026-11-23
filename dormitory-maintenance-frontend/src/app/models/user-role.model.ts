export const UserRoles = ['student', 'janitor', 'admin'] as const;

export type UserRole = (typeof UserRoles)[number];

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
  return role ? USER_ROLE_LABELS[role] : '???';
}
