import type { Paging, SupplyRequestList } from '@dormitory/shared';
import { createReducer, on } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';
import { SupplyRequestsActions } from './supply-requests.actions';

export interface SupplyRequestsState {
  /** The page that was loaded last. */
  query: Paging | null;
  list: SupplyRequestList | null;
  listLoading: boolean;
  listError: ErrorText | null;
  /** A change of a request is being saved. */
  changing: boolean;
}

export const initialSupplyRequestsState: SupplyRequestsState = {
  query: null,
  list: null,
  listLoading: false,
  listError: null,
  changing: false,
};

export const supplyRequestsReducer = createReducer<SupplyRequestsState>(
  initialSupplyRequestsState,
  // The earlier list stays visible until the new one arrives.
  on(SupplyRequestsActions.loadList, (state, { query }) => ({
    ...state,
    query,
    listLoading: true,
    listError: null,
  })),
  on(SupplyRequestsActions.listLoaded, (state, { list }) => ({
    ...state,
    list,
    listLoading: false,
  })),
  on(SupplyRequestsActions.loadListFailed, (state, { error }) => ({
    ...state,
    list: null,
    listLoading: false,
    listError: error,
  })),

  on(
    SupplyRequestsActions.order,
    SupplyRequestsActions.deliver,
    SupplyRequestsActions.reject,
    (state) => ({ ...state, changing: true }),
  ),
  on(SupplyRequestsActions.changed, SupplyRequestsActions.changeFailed, (state) => ({
    ...state,
    changing: false,
  })),
);
