import type { Me } from '@dormitory/shared';
import { createReducer, on, type ActionReducer } from '@ngrx/store';
import { SessionActions } from './session.actions';

export interface SessionState {
  user: Me | null;
  /** `ready` means that the server has answered, also when nobody is logged in. */
  status: 'loading' | 'ready' | 'failed';
}

const initialState: SessionState = { user: null, status: 'loading' };

export const sessionReducer = createReducer<SessionState>(
  initialState,
  on(SessionActions.load, () => initialState),
  on(SessionActions.loadFailed, () => ({ user: null, status: 'failed' })),
  on(SessionActions.loadSucceeded, SessionActions.loggedIn, (_, { user }) => ({
    user,
    status: 'ready',
  })),
  // The answer may arrive after the user has logged out.
  on(SessionActions.languageChanged, (state, { user }) =>
    state.user ? { ...state, user } : state,
  ),
  on(SessionActions.noUser, SessionActions.ended, () => ({ user: null, status: 'ready' })),
);

/**
 * Removes the data of all areas when the session ends, so that the next person on the device
 * cannot see it. New areas are covered without any change here.
 */
export function clearWhenEnded<State>(reducer: ActionReducer<State>): ActionReducer<State> {
  return (state, action) =>
    reducer(action.type === SessionActions.ended.type ? undefined : state, action);
}
