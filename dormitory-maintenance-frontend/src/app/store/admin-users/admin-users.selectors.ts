import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AdminUsersState } from './admin-users.state';

export const selectAdminUsersState = createFeatureSelector<AdminUsersState>('adminUsers');

export const selectAllAdminUsers = createSelector(selectAdminUsersState, (s) => s.users);
export const selectAdminUsersLoading = createSelector(selectAdminUsersState, (s) => s.loading);
export const selectAdminUsersError = createSelector(selectAdminUsersState, (s) => s.error);
export const selectAdminUsersSaving = createSelector(selectAdminUsersState, (s) => s.saving);
export const selectAdminUsersMutationError = createSelector(
  selectAdminUsersState,
  (s) => s.mutationError,
);
export const selectAdminUsersImportResult = createSelector(
  selectAdminUsersState,
  (s) => s.importResult,
);
export const selectActiveJanitors = createSelector(selectAllAdminUsers, (users) =>
  users.filter((u) => u.role === 'janitor' && u.isActive),
);
