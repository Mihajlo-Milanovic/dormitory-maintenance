import { createFeatureSelector, createSelector } from '@ngrx/store';
import { AdminSuppliesState } from './admin-supplies.state';

export const selectAdminSuppliesState =
  createFeatureSelector<AdminSuppliesState>('adminSupplies');

export const selectAllSupplyRequests = createSelector(
  selectAdminSuppliesState,
  (s) => s.supplyRequests,
);
export const selectAdminSuppliesLoading = createSelector(
  selectAdminSuppliesState,
  (s) => s.loading,
);
export const selectAdminSuppliesError = createSelector(selectAdminSuppliesState, (s) => s.error);
export const selectAdminSuppliesSavingIds = createSelector(
  selectAdminSuppliesState,
  (s) => s.savingIds,
);
export const selectAdminSuppliesMutationError = createSelector(
  selectAdminSuppliesState,
  (s) => s.mutationError,
);
