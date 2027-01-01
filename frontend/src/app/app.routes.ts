import type { Routes } from '@angular/router';
import { MANAGER_ROLES } from '@dormitory/shared';
import { loggedIn, visitorOnly } from './core/session.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [visitorOnly],
    loadComponent: () => import('./pages/login/login').then((file) => file.Login),
  },
  {
    path: 'activate',
    loadComponent: () => import('./pages/activate/activate').then((file) => file.Activate),
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./pages/forgot-password/forgot-password').then((file) => file.ForgotPassword),
  },
  {
    path: 'new-password',
    loadComponent: () =>
      import('./pages/new-password/new-password').then((file) => file.NewPassword),
  },
  {
    path: 'confirm-email',
    loadComponent: () =>
      import('./pages/confirm-email/confirm-email').then((file) => file.ConfirmEmail),
  },
  {
    // An address that does not match any of the children continues to the last route.
    path: '',
    canActivate: [loggedIn()],
    loadComponent: () => import('./layout/shell/shell').then((file) => file.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/home/home').then((file) => file.Home),
      },
      {
        path: 'reports',
        loadChildren: () =>
          import('./pages/reports/reports.routes').then((file) => file.reportsRoutes),
      },
      {
        path: 'jobs',
        canActivate: [loggedIn(['janitor'])],
        loadChildren: () => import('./pages/jobs/jobs.routes').then((file) => file.jobsRoutes),
      },
      {
        path: 'supply-requests',
        canActivate: [loggedIn(['janitor_supervisor'])],
        loadChildren: () =>
          import('./pages/supply-requests/supply-requests.routes').then(
            (file) => file.supplyRequestsRoutes,
          ),
      },
      {
        path: 'notifications',
        loadChildren: () =>
          import('./pages/notifications/notifications.routes').then(
            (file) => file.notificationsRoutes,
          ),
      },
      {
        path: 'accounts',
        canActivate: [loggedIn(MANAGER_ROLES)],
        loadChildren: () =>
          import('./pages/accounts/accounts.routes').then((file) => file.accountsRoutes),
      },
      {
        path: 'rooms',
        canActivate: [loggedIn(['dorm_manager'])],
        loadChildren: () => import('./pages/rooms/rooms.routes').then((file) => file.roomsRoutes),
      },
      {
        path: 'settings',
        loadComponent: () => import('./pages/settings/settings').then((file) => file.Settings),
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((file) => file.NotFound),
  },
];
