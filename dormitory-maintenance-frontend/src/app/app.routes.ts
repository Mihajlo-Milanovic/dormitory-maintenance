import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { guestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  {
    path: 'auth/login',
    title: 'Login',
    canActivate: [guestGuard],
    loadComponent: () => import('@components/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'auth/activate',
    title: 'Activate account',
    loadComponent: () =>
      import('@components/auth/activate-account/activate-account').then((m) => m.ActivateAccount),
  },
  {
    path: 'auth/forgot-password',
    title: 'Forgot password',
    loadComponent: () =>
      import('@components/auth/forgot-password/forgot-password').then((m) => m.ForgotPassword),
  },
  {
    path: 'auth/reset-password',
    title: 'Reset password',
    loadComponent: () =>
      import('@components/auth/reset-password/reset-password').then((m) => m.ResetPassword),
  },
  {
    path: 'admin',
    title: 'Administrator',
    canActivate: [authGuard, roleGuard(['admin'])],
    children: [
      {
        path: 'supplies',
        loadComponent: () =>
          import('./components/admin/supply-queue/supply-queue').then((m) => m.SupplyQueue),
      },
      {
        path: 'reassignment',
        loadComponent: () =>
          import('@components/admin/reassignment/reassignment.component').then(
            (m) => m.ReassignmentComponent,
          ),
      },
      {
        path: 'users',
        loadComponent: () =>
          import('@components/admin/user-management/user-management.component').then(
            (m) => m.UserManagementComponent,
          ),
      },
      {
        path: 'report/:id',
        loadComponent: () =>
          import('@components/common/report/report-detail/report-detail.component').then(
            (m) => m.ReportDetailComponent,
          ),
      },
      {
        path: '',
        redirectTo: 'supplies',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: 'student',
    title: 'Student',
    canActivate: [authGuard, roleGuard(['student'])],
    children: [
      {
        path: 'new',
        loadComponent: () =>
          import('@components/student/report-create/report-create').then((m) => m.ReportCreate),
      },
      {
        path: ':id',
        loadComponent: () =>
          import('@components/common/report/report-detail/report-detail.component').then(
            (m) => m.ReportDetailComponent,
          ),
      },
      {
        path: '',
        loadComponent: () =>
          import('@components/student/report-list/report-list').then((m) => m.ReportList),
      },
    ],
  },
  {
    path: 'janitor',
    title: 'Janitor',
    canActivate: [authGuard, roleGuard(['janitor'])],
    children: [
      {
        path: 'my-jobs',
        loadComponent: () =>
          import('@components/janitor/my-jobs/my-jobs.component').then((m) => m.MyJobsComponent),
      },
      {
        path: ':id',
        loadComponent: () =>
          import('@components/janitor/job-detail/job-detail.component').then(
            (m) => m.JobDetailComponent,
          ),
      },
      {
        path: '',
        loadComponent: () =>
          import('@components/janitor/janitor-feed/janitor-feed.component').then(
            (m) => m.JanitorFeedComponent,
          ),
      },
    ],
  },
  {
    path: '',
    redirectTo: 'auth/login',
    pathMatch: 'full',
  },
  {
    path: '**',
    loadComponent: () => import('@components/not-found/not-found').then((m) => m.NotFound),
  },
];
