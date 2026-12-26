import { MatPaginatorIntl } from '@angular/material/paginator';
import type { Routes } from '@angular/router';
import { canAdd, MANAGER_ROLES, ROLES } from '@dormitory/shared';
import { provideEffects } from '@ngrx/effects';
import { provideState } from '@ngrx/store';
import { MaterialLabels } from '../../core/material-labels';
import { loggedIn } from '../../core/session.guard';
import * as accountsEffects from '../../state/accounts/accounts.effects';
import { accountsReducer } from '../../state/accounts/accounts.reducer';
import { ACCOUNTS_FEATURE } from '../../state/accounts/accounts.selectors';

const loadForm = () => import('./account-form/account-form').then((file) => file.AccountForm);

export const accountsRoutes: Routes = [
  {
    path: '',
    providers: [
      provideState(ACCOUNTS_FEATURE, accountsReducer),
      provideEffects(accountsEffects),
      // Not in app.config.ts, because everyone would then download the whole table at start.
      { provide: MatPaginatorIntl, useClass: MaterialLabels },
    ],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./account-list/account-list').then((file) => file.AccountList),
      },
      {
        path: 'new',
        canActivate: [
          loggedIn(MANAGER_ROLES.filter((manager) => ROLES.some((role) => canAdd(manager, role)))),
        ],
        loadComponent: loadForm,
      },
      {
        path: ':id',
        loadComponent: () =>
          import('./account-details/account-details').then((file) => file.AccountDetails),
      },
      { path: ':id/edit', loadComponent: loadForm },
    ],
  },
];
