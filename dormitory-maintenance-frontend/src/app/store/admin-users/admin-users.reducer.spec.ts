import { adminUsersReducer } from './admin-users.reducer';
import { AdminUsersActions } from './admin-users.actions';
import { initialAdminUsersState } from './admin-users.state';
import { User } from '@models/user/user.model';

describe('adminUsersReducer', () => {
  const user = (overrides: Partial<User> = {}): User =>
    ({
      id: 'u1',
      email: 'a@b.com',
      name: 'A',
      role: 'student',
      isActive: true,
      createdAt: '2026-11-23T00:00:00Z',
      ...overrides,
    }) as User;

  it('loads users', () => {
    const loading = adminUsersReducer(initialAdminUsersState, AdminUsersActions.loadUsers());
    expect(loading.loading).toBe(true);
    const loaded = adminUsersReducer(
      loading,
      AdminUsersActions.loadUsersSuccess({ users: [user()] }),
    );
    expect(loaded.loading).toBe(false);
    expect(loaded.users).toEqual([user()]);
  });

  it('handles create success', () => {
    const prev = { ...initialAdminUsersState, users: [user({ id: 'u2' })], saving: true };
    const state = adminUsersReducer(prev, AdminUsersActions.createUserSuccess({ user: user() }));
    expect(state.saving).toBe(false);
    expect(state.users[0].id).toBe('u1');
  });

  it('stores the import result on success and clears it when a new import starts', () => {
    const result = { imported: 2, errors: [] };
    const prev = { ...initialAdminUsersState, saving: true };
    const succeeded = adminUsersReducer(prev, AdminUsersActions.importUsersCsvSuccess({ result }));
    expect(succeeded.saving).toBe(false);
    expect(succeeded.importResult).toEqual(result);

    const restarted = adminUsersReducer(
      succeeded,
      AdminUsersActions.importUsersCsv({ csv: 'a,b' }),
    );
    expect(restarted.saving).toBe(true);
    expect(restarted.importResult).toBeNull();
  });

  it('handles update success', () => {
    const prev = { ...initialAdminUsersState, users: [user({ isActive: true })], saving: true };
    const state = adminUsersReducer(
      prev,
      AdminUsersActions.updateUserSuccess({ user: user({ isActive: false }) }),
    );
    expect(state.users[0].isActive).toBe(false);
    expect(state.saving).toBe(false);
  });

  it('stores mutation error', () => {
    const prev = { ...initialAdminUsersState, saving: true };
    const state = adminUsersReducer(prev, AdminUsersActions.updateUserFailure({ error: 'bad' }));
    expect(state.saving).toBe(false);
    expect(state.mutationError).toBe('bad');
  });
});
