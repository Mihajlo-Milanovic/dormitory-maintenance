import { createFeatureSelector, createSelector } from '@ngrx/store';
import { JanitorsState } from './janitors.state';

export const selectJanitorsState = createFeatureSelector<JanitorsState>('janitors');

export const selectAllJanitors = createSelector(selectJanitorsState, (state) => state.janitors);
export const selectJanitorsLoading = createSelector(selectJanitorsState, (state) => state.loading);
export const selectJanitorsError = createSelector(selectJanitorsState, (state) => state.error);
export const selectJanitorsFilters = createSelector(selectJanitorsState, (state) => state.filters);
export const selectAvailableJanitors = createSelector(selectAllJanitors, (janitors) =>
  janitors.filter((janitor) => janitor.isAvailable),
);
