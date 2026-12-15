import { createReducer, on } from '@ngrx/store';
import { JanitorsActions } from './janitors.actions';
import { initialJanitorsState } from './janitors.state';

export const janitorsReducer = createReducer(
  initialJanitorsState,
  on(JanitorsActions.loadJanitors, (state, { filters }) => ({
    ...state,
    loading: true,
    error: null,
    filters: filters ?? state.filters,
  })),
  on(JanitorsActions.loadJanitorsSuccess, (state, { janitors }) => ({
    ...state,
    janitors,
    loading: false,
  })),
  on(JanitorsActions.loadJanitorsFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error,
  })),
  on(JanitorsActions.setFilters, (state, { filters }) => ({
    ...state,
    filters,
  })),
  on(JanitorsActions.clearFilters, (state) => ({
    ...state,
    filters: {},
  })),
);
