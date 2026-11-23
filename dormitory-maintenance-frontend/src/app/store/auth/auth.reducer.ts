import { createReducer, on } from '@ngrx/store';
import { AuthActions } from './auth.actions';
import { initialAuthState } from './auth.state';

export const authReducer = createReducer(
  initialAuthState,
  on(AuthActions.sessionRestoreRequested, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(
    AuthActions.sessionRestoreSucceeded,
    AuthActions.loginSuccess,
    AuthActions.loadCurrentUserSuccess,
    (state, { user }) => ({
      ...state,
      user,
      isAuthenticated: true,
      loading: false,
      initialized: true,
      error: null,
    }),
  ),
  on(AuthActions.sessionRestoreNoSession, () => ({
    ...initialAuthState,
    initialized: true,
  })),
  on(AuthActions.sessionRestoreFailed, (state, { error }) => ({
    ...initialAuthState,
    initialized: true,
    error,
  })),
  on(AuthActions.login, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(AuthActions.loginFailure, (state, { error }) => ({
    ...state,
    loading: false,
    initialized: true,
    error,
  })),
  on(AuthActions.logoutSuccess, () => ({
    ...initialAuthState,
    initialized: true,
  })),
  on(AuthActions.loadCurrentUser, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(AuthActions.loadCurrentUserFailure, (state, { error }) => ({
    ...initialAuthState,
    initialized: true,
    error,
  })),
  on(AuthActions.sessionRestoreFinished, (state) => ({
    ...state,
    initialized: true,
  })),
);
