import { MANAGER_ROLES, ROLES, type Role } from '@dormitory/shared';

export interface MenuItem {
  path: string;
  /** Key of the text. */
  label: string;
  roles: readonly Role[];
  /** The item is not marked as open on pages below its address. */
  exact?: boolean;
}

const MENU: readonly MenuItem[] = [
  { path: '/', label: 'menu.home', roles: ROLES, exact: true },
  { path: '/reports', label: 'menu.reports', roles: ROLES, exact: true },
  { path: '/reports/all', label: 'menu.allReports', roles: ['janitor_supervisor'] },
  { path: '/jobs', label: 'menu.jobs', roles: ['janitor'] },
  { path: '/supply-requests', label: 'menu.supplyRequests', roles: ['janitor_supervisor'] },
  { path: '/accounts', label: 'menu.accounts', roles: MANAGER_ROLES },
  { path: '/rooms', label: 'menu.rooms', roles: ['dorm_manager'] },
  { path: '/settings', label: 'menu.settings', roles: ROLES },
];

/** The pages for a role. The menu and the home page show the same ones. */
export function menuFor(role: Role): MenuItem[] {
  return MENU.filter(({ roles }) => roles.includes(role));
}
