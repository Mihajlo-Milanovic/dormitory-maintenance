import { authReducer } from './auth.reducer';
import { AuthActions } from './auth.actions';
import { initialAuthState } from './auth.state';
import { User } from '@models/user/user.model';

describe('authReducer session lifecycle', () => {
  const user: User = {
    id: 'u1',
    name: 'Test User',
    email: 'test@example.com',
    role: 'student',
  } as User;

  it('marks loading on session restore request', () => {
    const state = authReducer(initialAuthState, AuthActions.sessionRestoreRequested());
    expect(state.loading).toBe(true);
    expect(state.initialized).toBe(false);
    expect(state.error).toBeNull();
  });

  it('sets authenticated user on session restore success', () => {
    const state = authReducer(initialAuthState, AuthActions.sessionRestoreSucceeded({ user }));
    expect(state.user).toEqual(user);
    expect(state.isAuthenticated).toBe(true);
    expect(state.loading).toBe(false);
    expect(state.initialized).toBe(true);
    expect(state.error).toBeNull();
  });

  it('clears session on no session', () => {
    const prev = { ...initialAuthState, loading: true, error: 'x' };
    const state = authReducer(prev, AuthActions.sessionRestoreNoSession());
    expect(state).toEqual({ ...initialAuthState, initialized: true });
  });

  it('clears session and stores error on restore failure', () => {
    const prev = { ...initialAuthState, user, isAuthenticated: true, loading: true };
    const state = authReducer(prev, AuthActions.sessionRestoreFailed({ error: 'boom' }));
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.loading).toBe(false);
    expect(state.initialized).toBe(true);
    expect(state.error).toBe('boom');
  });

  it('treats cross-tab logout success as initialized logged-out state', () => {
    const prev = { ...initialAuthState, user, isAuthenticated: true };
    const state = authReducer(prev, AuthActions.logoutSuccess());
    expect(state).toEqual({ ...initialAuthState, initialized: true });
  });
});
