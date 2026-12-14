import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { AuthEffects } from './auth.effects';
import { AuthActions } from './auth.actions';
import { AuthService } from '@services/auth.service';
import { selectIsAuthenticated } from './auth.selectors';
import { User } from '@models/user/user.model';
import { ReportsActions } from '@store/reports/reports.actions';
import { SuppliesActions } from '@store/supplies/supplies.actions';

describe('AuthEffects session lifecycle', () => {
  let actions$: Subject<any>;
  let effects: AuthEffects;
  let store: MockStore;
  let authService: {
    getAccessToken: ReturnType<typeof vi.fn>;
    getCurrentUser: ReturnType<typeof vi.fn>;
    refreshToken: ReturnType<typeof vi.fn>;
    setAccessToken: ReturnType<typeof vi.fn>;
    sessionEvents$: Subject<'login' | 'logout'>;
  };
  let router: { navigate: ReturnType<typeof vi.fn>; url: string };

  const user: User = {
    id: 'u1',
    name: 'Test User',
    email: 'test@example.com',
    role: 'student',
  } as User;

  beforeEach(() => {
    actions$ = new Subject();
    authService = {
      getAccessToken: vi.fn(),
      getCurrentUser: vi.fn(),
      refreshToken: vi.fn(),
      setAccessToken: vi.fn(),
      sessionEvents$: new Subject<'login' | 'logout'>(),
    };
    router = { navigate: vi.fn(), url: '/student' };

    TestBed.configureTestingModule({
      providers: [
        AuthEffects,
        provideMockActions(() => actions$ as Observable<any>),
        provideMockStore({ selectors: [{ selector: selectIsAuthenticated, value: false }] }),
        { provide: AuthService, useValue: authService },
        { provide: Router, useValue: router },
      ],
    });

    effects = TestBed.inject(AuthEffects);
    store = TestBed.inject(MockStore);
  });

  it('restores session with existing token', () => {
    authService.getAccessToken.mockReturnValue('token');
    authService.getCurrentUser.mockReturnValue(of(user));
    const results: any[] = [];
    effects.sessionRestoreRequested$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.sessionRestoreRequested());

    expect(results).toEqual([AuthActions.sessionRestoreSucceeded({ user })]);
    expect(authService.getCurrentUser).toHaveBeenCalled();
  });

  it('fails restore with existing token and clears token', () => {
    authService.getAccessToken.mockReturnValue('token');
    authService.getCurrentUser.mockReturnValue(throwError(() => new Error('bad')));
    const results: any[] = [];
    effects.sessionRestoreRequested$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.sessionRestoreRequested());

    expect(authService.setAccessToken).toHaveBeenCalledWith(null);
    expect(results[0].type).toBe(AuthActions.sessionRestoreFailed.type);
  });

  it('restores session by refresh when no token', () => {
    authService.getAccessToken.mockReturnValue(null);
    authService.refreshToken.mockReturnValue(of({ user, accessToken: 'a' }));
    const results: any[] = [];
    effects.sessionRestoreRequested$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.sessionRestoreRequested());

    expect(results).toEqual([AuthActions.sessionRestoreSucceeded({ user })]);
  });

  it('reports no session when refresh restore fails', () => {
    authService.getAccessToken.mockReturnValue(null);
    authService.refreshToken.mockReturnValue(throwError(() => new Error('no')));
    const results: any[] = [];
    effects.sessionRestoreRequested$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.sessionRestoreRequested());

    expect(authService.setAccessToken).toHaveBeenCalledWith(null);
    expect(results).toEqual([AuthActions.sessionRestoreNoSession()]);
  });

  it('maps cross-tab session events to actions', () => {
    const results: any[] = [];
    effects.crossTabSessionEvents$.subscribe((a) => results.push(a));

    authService.sessionEvents$.next('logout');

    expect(results).toEqual([AuthActions.crossTabSessionEventReceived({ event: 'logout' })]);
  });

  it('clears token and logs out on cross-tab logout', () => {
    const results: any[] = [];
    effects.handleCrossTabLogout$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.crossTabSessionEventReceived({ event: 'logout' }));

    expect(authService.setAccessToken).toHaveBeenCalledWith(null);
    expect(results).toEqual([AuthActions.logoutSuccess()]);
  });

  it('restores on cross-tab login when unauthenticated and no token', () => {
    authService.getAccessToken.mockReturnValue(null);
    authService.refreshToken.mockReturnValue(of({ user, accessToken: 'a' }));
    store.overrideSelector(selectIsAuthenticated, false);
    const results: any[] = [];
    effects.handleCrossTabLogin$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.crossTabSessionEventReceived({ event: 'login' }));

    expect(results).toEqual([AuthActions.sessionRestoreSucceeded({ user })]);
  });

  it('ignores cross-tab login when already authenticated', () => {
    authService.getAccessToken.mockReturnValue('token');
    store.overrideSelector(selectIsAuthenticated, true);
    const results: any[] = [];
    effects.handleCrossTabLogin$.subscribe((a) => results.push(a));

    actions$.next(AuthActions.crossTabSessionEventReceived({ event: 'login' }));

    expect(results).toEqual([]);
    expect(authService.refreshToken).not.toHaveBeenCalled();
  });

  it('navigates on login success', () => {
    effects.loginSuccess$.subscribe();
    actions$.next(AuthActions.loginSuccess({ user }));
    expect(router.navigate).toHaveBeenCalledWith(['/student']);
  });

  it('navigates on cross-tab restore success only from login route', () => {
    router.url = '/auth/login';
    effects.crossTabLoginSuccess$.subscribe();
    actions$.next(AuthActions.sessionRestoreSucceeded({ user }));
    expect(router.navigate).toHaveBeenCalledWith(['/student']);
  });

  it('resets reports and supplies on session boundaries', () => {
    const reportResults: any[] = [];
    const supplyResults: any[] = [];
    effects.resetReportsOnSessionBoundary$.subscribe((action) => reportResults.push(action));
    effects.resetSuppliesOnSessionBoundary$.subscribe((action) => supplyResults.push(action));

    actions$.next(AuthActions.loginSuccess({ user }));
    actions$.next(AuthActions.logoutSuccess());

    expect(reportResults).toEqual([
      ReportsActions.resetReports(),
      ReportsActions.resetReports(),
    ]);
    expect(supplyResults).toEqual([
      SuppliesActions.resetSupplies(),
      SuppliesActions.resetSupplies(),
    ]);
  });
});
