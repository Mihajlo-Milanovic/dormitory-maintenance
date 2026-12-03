import { createFeatureSelector, createSelector } from '@ngrx/store';
import { SupplyStatus } from '@models/supply.model';
import { SuppliesState } from './supplies.state';

export const selectSuppliesState = createFeatureSelector<SuppliesState>('supplies');

export const selectSupplyEntities = createSelector(selectSuppliesState, (state) => state.entities);
export const selectSupplyIds = createSelector(selectSuppliesState, (state) => state.ids);

export const selectAllSupplyRequests = createSelector(
  selectSupplyEntities,
  selectSupplyIds,
  (entities, ids) => ids.map((id) => entities[id]).filter((request) => !!request),
);

export const selectSupplyRequestsByReport = (reportId: string) =>
  createSelector(selectAllSupplyRequests, (requests) =>
    requests.filter((request) => request.reportId === reportId),
  );

export const selectSupplyRequestsByStatus = (status: SupplyStatus) =>
  createSelector(selectAllSupplyRequests, (requests) =>
    requests.filter((request) => request.status === status),
  );

export const selectSuppliesListStatus = createSelector(
  selectSuppliesState,
  (state) => state.listStatus,
);
export const selectSuppliesListError = createSelector(
  selectSuppliesState,
  (state) => state.listError,
);
export const selectSuppliesRequestingReportIds = createSelector(
  selectSuppliesState,
  (state) => state.requestingReportIds,
);
export const selectSuppliesSavingIds = createSelector(
  selectSuppliesState,
  (state) => state.savingIds,
);
export const selectSuppliesMutationError = createSelector(
  selectSuppliesState,
  (state) => state.mutationError,
);
