import { MANAGER_ROLES, ROLES, type Role } from '@dormitory/shared';

export interface MenuItem {
  path: string;
  /** Key of the text. */
  label: string;
  roles: readonly Role[];
}

const MENU: readonly MenuItem[] = [
  { path: '/', label: 'menu.home', roles: ROLES },
  { path: '/accounts', label: 'menu.accounts', roles: MANAGER_ROLES },
  { path: '/rooms', label: 'menu.rooms', roles: ['dorm_manager'] },
  { path: '/settings', label: 'menu.settings', roles: ROLES },
];

/** The pages for a role. The menu and the home page show the same ones. */
export function menuFor(role: Role): MenuItem[] {
  return MENU.filter(({ roles }) => roles.includes(role));
}
