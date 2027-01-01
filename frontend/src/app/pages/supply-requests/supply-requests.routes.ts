import type { Routes } from '@angular/router';
import { provideSupplyRequests } from '../../state/supply-requests/provide-supply-requests';

export const supplyRequestsRoutes: Routes = [
  {
    path: '',
    providers: [provideSupplyRequests()],
    loadComponent: () => import('./supply-list/supply-list').then((file) => file.SupplyList),
  },
];
