import { createFeatureSelector, createSelector } from '@ngrx/store';
import type { SupplyRequestsState } from './supply-requests.reducer';

export const SUPPLY_REQUESTS_FEATURE = 'supplyRequests';

const selectSupplyRequests = createFeatureSelector<SupplyRequestsState>(SUPPLY_REQUESTS_FEATURE);

export const selectSupplyQuery = createSelector(selectSupplyRequests, ({ query }) => query);
export const selectSupplyList = createSelector(selectSupplyRequests, ({ list }) => list);
export const selectSupplyListLoading = createSelector(
  selectSupplyRequests,
  ({ listLoading }) => listLoading,
);
export const selectSupplyListError = createSelector(
  selectSupplyRequests,
  ({ listError }) => listError,
);
export const selectSupplyChanging = createSelector(
  selectSupplyRequests,
  ({ changing }) => changing,
);
