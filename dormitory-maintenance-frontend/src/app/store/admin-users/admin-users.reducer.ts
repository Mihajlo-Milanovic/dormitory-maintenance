import { createReducer, on } from '@ngrx/store';
import { AdminUsersActions } from './admin-users.actions';
import { initialAdminUsersState } from './admin-users.state';

export const adminUsersReducer = createReducer(
  initialAdminUsersState,
  on(AdminUsersActions.loadUsers, (state) => ({ ...state, loading: true, error: null })),
  on(AdminUsersActions.loadUsersSuccess, (state, { users }) => ({
    ...state,
    users,
    loading: false,
  })),
  on(AdminUsersActions.loadUsersFailure, (state, { error }) => ({
    ...state,
    loading: false,
    error,
  })),
  on(
    AdminUsersActions.createUser,
    AdminUsersActions.updateUser,
    AdminUsersActions.resendActivationEmail,
    (state) => ({
      ...state,
      saving: true,
      mutationError: null,
    })),
  on(AdminUsersActions.importUsersCsv, (state) => ({
    ...state,
    saving: true,
    mutationError: null,
    importResult: null,
  })),
  on(AdminUsersActions.createUserSuccess, (state, { user }) => ({
    ...state,
    users: [user, ...state.users.filter((u) => u.id !== user.id)],
    saving: false,
  })),
  on(AdminUsersActions.importUsersCsvSuccess, (state, { result }) => ({
    ...state,
    saving: false,
    importResult: result,
  })),
  on(AdminUsersActions.updateUserSuccess, (state, { user }) => ({
    ...state,
    users: state.users.map((u) => (u.id === user.id ? user : u)),
    saving: false,
  })),
  on(AdminUsersActions.importUsersCsvFailure, (state, { error }) => ({
    ...state,
    saving: false,
    mutationError: error,
    importResult: null,
  })),
  on(
    AdminUsersActions.createUserFailure,
    AdminUsersActions.updateUserFailure,
    AdminUsersActions.resendActivationEmailFailure,
    (state, { error }) => ({
      ...state,
      saving: false,
      mutationError: error,
    }),
  ),
  on(AdminUsersActions.resendActivationEmailSuccess, (state) => ({
    ...state,
    saving: false,
    mutationError: null,
  })),
);
