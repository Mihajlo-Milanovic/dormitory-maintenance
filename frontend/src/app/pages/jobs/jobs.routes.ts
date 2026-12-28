import type { Routes } from '@angular/router';
import { provideReports } from '../../state/reports/provide-reports';

export const jobsRoutes: Routes = [
  {
    path: '',
    providers: [provideReports()],
    loadComponent: () => import('./job-list/job-list').then((file) => file.JobList),
  },
];
