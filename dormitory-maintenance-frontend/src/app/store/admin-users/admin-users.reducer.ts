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
    AdminUsersActions.importUsersCsv,
    AdminUsersActions.updateUser,
    (state) => ({ ...state, saving: true, mutationError: null }),
  ),
  on(AdminUsersActions.createUserSuccess, (state, { user }) => ({
    ...state,
    users: [user, ...state.users.filter((u) => u.id !== user.id)],
    saving: false,
  })),
  on(AdminUsersActions.importUsersCsvSuccess, (state) => ({ ...state, saving: false })),
  on(AdminUsersActions.updateUserSuccess, (state, { user }) => ({
    ...state,
    users: state.users.map((u) => (u.id === user.id ? user : u)),
    saving: false,
  })),
  on(
    AdminUsersActions.createUserFailure,
    AdminUsersActions.importUsersCsvFailure,
    AdminUsersActions.updateUserFailure,
    (state, { error }) => ({ ...state, saving: false, mutationError: error }),
  ),
);
