import { MatPaginatorIntl } from '@angular/material/paginator';
import type { Routes } from '@angular/router';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { MaterialLabels } from '../../core/material-labels';
import * as accountsEffects from '../../state/accounts/accounts.effects';
import { accountsReducer } from '../../state/accounts/accounts.reducer';
import { ACCOUNTS_FEATURE } from '../../state/accounts/accounts.selectors';
import { provideRooms } from '../../state/rooms/provide-rooms';

const loadForm = () => import('./account-form/account-form').then((file) => file.AccountForm);

export const accountsRoutes: Routes = [
  {
    path: '',
    providers: [
      provideState(ACCOUNTS_FEATURE, accountsReducer),
      provideEffects(accountsEffects),
      // For choosing a room. The list is loaded only when a room is chosen.
      provideRooms(),
      // Not in app.config.ts, because everyone would then download the whole table at start.
      { provide: MatPaginatorIntl, useClass: MaterialLabels },
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./account-list/account-list').then((file) => file.AccountList),
      },
      { path: 'new', loadComponent: loadForm },
      {
        path: ':id',
        loadComponent: () =>
          import('./account-details/account-details').then((file) => file.AccountDetails),
      },
      { path: ':id/edit', loadComponent: loadForm },
    ],
  },
];
