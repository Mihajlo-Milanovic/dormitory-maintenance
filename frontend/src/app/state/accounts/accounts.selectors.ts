import { createFeatureSelector, createSelector } from '@ngrx/store';
import type { AccountsState } from './accounts.reducer';

export const ACCOUNTS_FEATURE = 'accounts';

const selectAccounts = createFeatureSelector<AccountsState>(ACCOUNTS_FEATURE);

export const selectAccountList = createSelector(selectAccounts, ({ list }) => list);
export const selectAccountListLoading = createSelector(
  selectAccounts,
  ({ listLoading }) => listLoading,
);
export const selectAccountListError = createSelector(selectAccounts, ({ listError }) => listError);

export const selectAccount = createSelector(selectAccounts, ({ account }) => account);
export const selectAccountLoading = createSelector(
  selectAccounts,
  ({ accountLoading }) => accountLoading,
);
export const selectAccountError = createSelector(
  selectAccounts,
  ({ accountError }) => accountError,
);
export const selectImporting = createSelector(selectAccounts, ({ importing }) => importing);
export const selectImportResult = createSelector(
  selectAccounts,
  ({ importResult }) => importResult,
);
export const selectImportFailure = createSelector(
  selectAccounts,
  ({ importFailure }) => importFailure,
);
export const selectAccountChanging = createSelector(selectAccounts, ({ changing }) => changing);
