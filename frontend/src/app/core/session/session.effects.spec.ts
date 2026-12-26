import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { of, type Observable } from 'rxjs';
import { provideTestTranslations } from '../../../testing/translations';
import { testUser } from '../../../testing/users';
import { LanguageService } from '../language.service';
import { SessionActions } from './session.actions';
import * as effects from './session.effects';

const navigateByUrl = vi.fn();
const open = vi.fn();
let http: HttpTestingController;

beforeEach(() => {
  vi.clearAllMocks();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideTestTranslations(),
      { provide: Router, useValue: { navigateByUrl } },
      { provide: MatSnackBar, useValue: { open } },
    ],
  });
  http = TestBed.inject(HttpTestingController);
});

/** Runs an effect with one action and returns what it sends. */
function run(effect: (actions: Actions) => Observable<unknown>, action: Action): unknown[] {
  const sent: unknown[] = [];
  TestBed.runInInjectionContext(() => effect(new Actions(of(action)))).subscribe((value) =>
    sent.push(value),
  );
  return sent;
}
const refuse = (url: string, code: string, status: number) =>
  http.expectOne(url).flush({ code }, { status, statusText: code });

describe('loading the user', () => {
  test('finds who is logged in', () => {
    const sent = run(effects.load, SessionActions.load());
    http.expectOne('/api/me').flush(testUser);

    expect(sent).toEqual([SessionActions.loadSucceeded({ user: testUser })]);
  });

  test.each([
    ['NOT_LOGGED_IN', 401, SessionActions.noUser()],
    ['INTERNAL_ERROR', 500, SessionActions.loadFailed()],
  ])('understands %s', (code, status, action) => {
    const sent = run(effects.load, SessionActions.load());
    refuse('/api/me', code, status);

    expect(sent).toEqual([action]);
  });
});

describe('logging out', () => {
  test('ends the session', () => {
    const sent = run(effects.logOut, SessionActions.logOut());
    http.expectOne({ url: '/api/auth/logout', method: 'POST' }).flush(null);

    expect(sent).toEqual([SessionActions.ended()]);
  });

  test('also works when the session has already ended', () => {
    const sent = run(effects.logOut, SessionActions.logOut());
    refuse('/api/auth/logout', 'NOT_LOGGED_IN', 401);

    expect(sent).toEqual([SessionActions.ended()]);
  });

  test('keeps the user logged in when it fails', () => {
    const sent = run(effects.logOut, SessionActions.logOut());
    refuse('/api/auth/logout', 'INTERNAL_ERROR', 500);

    const error = { key: 'errors.INTERNAL_ERROR', params: {} };
    expect(sent).toEqual([SessionActions.logOutFailed({ error })]);
  });

  test('explains the failure', async () => {
    await TestBed.inject(LanguageService).use('en');
    const error = { key: 'errors.OFFLINE', params: {} };
    run(effects.showLogOutError, SessionActions.logOutFailed({ error }));

    expect(open.mock.calls[0]?.[0]).toContain('The server cannot be reached');
  });
});

test.each([
  SessionActions.loadSucceeded({ user: testUser }),
  SessionActions.loggedIn({ user: testUser }),
])('uses the language of the user after $type', async (action) => {
  run(effects.useLanguageOfUser, action);

  await vi.waitFor(() => expect(TestBed.inject(LanguageService).current()).toBe('sr'));
});

test('opens the home page after login', () => {
  run(effects.openHome, SessionActions.loggedIn({ user: testUser }));
  expect(navigateByUrl).toHaveBeenLastCalledWith('/');
});

test('opens the login page when the session ends', () => {
  run(effects.openLogin, SessionActions.ended());
  expect(navigateByUrl).toHaveBeenLastCalledWith('/login');
});
