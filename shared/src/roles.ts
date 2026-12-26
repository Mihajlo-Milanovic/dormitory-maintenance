export const ROLES = [
  'student',
  'janitor',
  'janitor_supervisor',
  'porter',
  'dorm_manager',
  'admin',
] as const;

export type Role = (typeof ROLES)[number];

/** Which accounts each role can manage. This is the only place with this table. */
export const MANAGED_ROLES: Readonly<Record<Role, readonly Role[]>> = {
  student: [],
  janitor: [],
  janitor_supervisor: ['janitor'],
  porter: [],
  dorm_manager: ['student'],
  admin: ['admin', 'dorm_manager', 'janitor_supervisor', 'porter'],
};

/** The roles that manage any accounts. */
export const MANAGER_ROLES: readonly Role[] = ROLES.filter(
  (role) => MANAGED_ROLES[role].length > 0,
);
