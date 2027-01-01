import { MatPaginatorIntl } from '@angular/material/paginator';
import type { Routes } from '@angular/router';
import { MaterialLabels } from '../../core/material-labels';

export const notificationsRoutes: Routes = [
  {
    path: '',
    providers: [{ provide: MatPaginatorIntl, useClass: MaterialLabels }],
    loadComponent: () =>
      import('./notification-list/notification-list').then((file) => file.NotificationList),
  },
];
