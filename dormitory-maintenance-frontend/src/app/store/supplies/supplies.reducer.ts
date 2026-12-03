import { createReducer, on } from '@ngrx/store';
import { SupplyRequest } from '@models/supply.model';
import { SuppliesActions } from './supplies.actions';
import { initialSuppliesState, SuppliesState } from './supplies.state';

function upsertSupply(state: SuppliesState, supplyRequest: SupplyRequest): SuppliesState {
  return {
    ...state,
    entities: { ...state.entities, [supplyRequest.id]: supplyRequest },
    ids: state.ids.includes(supplyRequest.id)
      ? state.ids
      : [supplyRequest.id, ...state.ids],
  };
}

export const suppliesReducer = createReducer(
  initialSuppliesState,
  on(SuppliesActions.loadSupplyRequests, (state) => ({
    ...state,
    listStatus: 'loading',
    listError: null,
  })),
  on(SuppliesActions.loadSupplyRequestsSuccess, (state, { requests }) => {
    const entities: Record<string, SupplyRequest> = {};
    const ids: string[] = [];
    for (const request of requests) {
      if (!entities[request.id]) ids.push(request.id);
      entities[request.id] = request;
    }
    return { ...state, entities, ids, listStatus: 'loaded' };
  }),
  on(SuppliesActions.loadSupplyRequestsFailure, (state, { error }) => ({
    ...state,
    listStatus: 'error',
    listError: error,
  })),

  on(SuppliesActions.requestSupplies, (state, { reportId }) => ({
    ...state,
    requestingReportIds: state.requestingReportIds.includes(reportId)
      ? state.requestingReportIds
      : [...state.requestingReportIds, reportId],
    mutationError: null,
  })),
  on(SuppliesActions.requestSuppliesSuccess, (state, { supplyRequest }) => ({
    ...upsertSupply(state, supplyRequest),
    requestingReportIds: state.requestingReportIds.filter(
      (reportId) => reportId !== supplyRequest.reportId,
    ),
  })),
  on(SuppliesActions.requestSuppliesFailure, (state, { reportId, error }) => ({
    ...state,
    requestingReportIds: state.requestingReportIds.filter((id) => id !== reportId),
    mutationError: error,
  })),

  on(SuppliesActions.updateSupplyRequest, (state, { id }) => ({
    ...state,
    savingIds: state.savingIds.includes(id) ? state.savingIds : [...state.savingIds, id],
    mutationError: null,
  })),
  on(SuppliesActions.updateSupplyRequestSuccess, (state, { supplyRequest }) => ({
    ...upsertSupply(state, supplyRequest),
    savingIds: state.savingIds.filter((id) => id !== supplyRequest.id),
  })),
  on(SuppliesActions.updateSupplyRequestFailure, (state, { id, error }) => ({
    ...state,
    savingIds: state.savingIds.filter((savingId) => savingId !== id),
    mutationError: error,
  })),

  on(SuppliesActions.resetSupplies, () => initialSuppliesState),
);
