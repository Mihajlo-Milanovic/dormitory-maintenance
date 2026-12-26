import type { Routes } from '@angular/router';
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
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((file) => file.NotFound),
  },
];
