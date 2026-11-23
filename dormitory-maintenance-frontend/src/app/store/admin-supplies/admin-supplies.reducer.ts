import { createReducer, on } from '@ngrx/store';
import { AdminSuppliesActions } from './admin-supplies.actions';
import { initialAdminSuppliesState } from './admin-supplies.state';

export const adminSuppliesReducer = createReducer(
  initialAdminSuppliesState,
  on(AdminSuppliesActions.loadSupplyRequests, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(AdminSuppliesActions.loadSupplyRequestsSuccess, (state, { requests }) => ({
    ...state,
    supplyRequests: requests,
    loading: false,
  })),
  on(AdminSuppliesActions.loadSupplyRequestsFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error,
  })),
  on(AdminSuppliesActions.updateSupplyRequest, (state, { id }) => ({
    ...state,
    savingIds: state.savingIds.includes(id) ? state.savingIds : [...state.savingIds, id],
    mutationError: null,
  })),
  on(AdminSuppliesActions.updateSupplyRequestSuccess, (state, { request }) => ({
    ...state,
    supplyRequests: state.supplyRequests.map((r) => (r.id === request.id ? request : r)),
    savingIds: state.savingIds.filter((id) => id !== request.id),
  })),
  on(AdminSuppliesActions.updateSupplyRequestFailure, (state, { id, error }) => ({
    ...state,
    savingIds: state.savingIds.filter((savingId) => savingId !== id),
    mutationError: error,
  })),
);
