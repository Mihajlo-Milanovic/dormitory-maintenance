import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/home').then((file) => file.Home),
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found/not-found').then((file) => file.NotFound),
  },
];
