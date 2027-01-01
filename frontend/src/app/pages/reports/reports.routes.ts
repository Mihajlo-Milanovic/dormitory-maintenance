import type { Routes } from '@angular/router';
import { loggedIn } from '../../core/session.guard';
import { provideReports } from '../../state/reports/provide-reports';

const loadForm = () => import('./report-form/report-form').then((file) => file.ReportForm);
const loadReportList = () => import('./report-list/report-list').then((file) => file.ReportList);

export const reportsRoutes: Routes = [
  {
    path: '',
    providers: [provideReports()],
    children: [
      { path: '', pathMatch: 'full', data: { view: 'own' }, loadComponent: loadReportList },
      {
        path: 'all',
        canActivate: [loggedIn(['janitor_supervisor'])],
        data: { view: 'all' },
        loadComponent: loadReportList,
      },
      { path: 'new', loadComponent: loadForm },
      {
        path: ':id',
        loadComponent: () =>
          import('./report-details/report-details').then((file) => file.ReportDetails),
      },
      { path: ':id/edit', loadComponent: loadForm },
      {
        path: ':id/supplies',
        canActivate: [loggedIn(['janitor'])],
        loadComponent: () => import('./supply-form/supply-form').then((file) => file.SupplyForm),
      },
    ],
  },
];
