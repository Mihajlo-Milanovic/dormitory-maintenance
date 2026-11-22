import { createReducer, on } from '@ngrx/store';
import { AuthActions } from '@store/actions/auth.actions';
import { initialState } from '@store/state/app.state';

export const authReducer = createReducer(
  initialState.auth,
  on(AuthActions.login, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(AuthActions.loginSuccess, (state, { ...user }) => ({
    ...state,
    user,
    isAuthenticated: true,
    loading: false,
    initialized: true,
    error: null,
  })),
  on(AuthActions.loginFailure, (state, { error }) => ({
    ...state,
    loading: false,
    initialized: true,
    error,
  })),
  on(AuthActions.logoutSuccess, () => ({
    ...initialState.auth,
    initialized: true,
  })),
  on(AuthActions.loadCurrentUser, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(AuthActions.loadCurrentUserSuccess, (state, { ...user }) => ({
    ...state,
    user,
    isAuthenticated: true,
    loading: false,
    initialized: true,
    error: null,
  })),
  on(AuthActions.loadCurrentUserFailure, (state, { error }) => ({
    ...initialState.auth,
    initialized: true,
    error,
  })),
  on(AuthActions.sessionRestoreFinished, (state) => ({
    ...state,
    initialized: true,
  })),
);
