import { createFeatureSelector, createSelector } from '@ngrx/store';
import type { SessionState } from './session.reducer';

export const selectSession = createFeatureSelector<SessionState>('session');
export const selectUser = createSelector(selectSession, ({ user }) => user);
export const selectSessionStatus = createSelector(selectSession, ({ status }) => status);
