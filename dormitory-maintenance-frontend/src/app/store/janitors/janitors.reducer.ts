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
  on(JanitorsActions.loadJanitorsSuccess, (state, { janitors }) => {
    janitors.forEach((j) => (state.entities[j.id] = j));
    return {
      ...state,
      entities: { ...state.entities },
      ids: [...janitors.filter((j) => state.ids.includes(j.id)).map((j) => j.id), ...state.ids],
      loading: false,
    };
  }),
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
