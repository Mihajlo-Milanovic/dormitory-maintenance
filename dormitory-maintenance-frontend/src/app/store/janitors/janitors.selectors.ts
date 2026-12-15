import { createFeatureSelector, createSelector } from '@ngrx/store';
import { JanitorsState } from './janitors.state';
import { selectReportEntities, selectReportIds, selectReportsState } from '@store/reports/reports.selectors';
import { Report } from '@models/report/report.model';
import { JanitorListItem } from '@models/user/janitor.model';

export const selectJanitorsState = createFeatureSelector<JanitorsState>('janitors');

export const selectJanitorEntities = createSelector(selectJanitorsState, (state) => state.entities);
export const selectJanitorIds = createSelector(selectJanitorsState, (state) => state.ids);


export const selectAllJanitors = createSelector(selectJanitorsState, (state) => state.entities);
export const selectJanitorById = (id: string) =>
  createSelector(selectJanitorEntities, (entities) => entities[id] ?? null);

export const selectJanitorsLoading = createSelector(selectJanitorsState, (state) => state.loading);
export const selectJanitorsError = createSelector(selectJanitorsState, (state) => state.error);
export const selectJanitorsFilters = createSelector(selectJanitorsState, (state) => state.filters);
export const selectAvailableJanitors = createSelector(
  selectJanitorEntities,
  selectJanitorIds,
  (entities, ids) => ids.map((id) => entities[id]).filter((janitor): janitor is JanitorListItem => !!janitor && janitor.isAvailable),
);
