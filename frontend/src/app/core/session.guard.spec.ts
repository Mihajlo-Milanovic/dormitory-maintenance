import { TestBed } from '@angular/core/testing';
import {
  provideRouter,
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  type RouterStateSnapshot,
} from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import type { Observable } from 'rxjs';
import { testUser } from '../../testing/users';
import { loggedIn, visitorOnly } from './session.guard';
import type { SessionState } from './session/session.reducer';

const visitor: SessionState = { user: null, status: 'ready' };
const student: SessionState = { user: testUser, status: 'ready' };

/** Returns `true` or the address of the other page. Empty while the guard is waiting. */
function check(guard: CanActivateFn, session: SessionState): string[] {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideMockStore({ initialState: { session } })],
  });
  const results: string[] = [];
  TestBed.runInInjectionContext(
    () =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot) as Observable<{
        toString(): string;
      }>,
  ).subscribe((result) => results.push(result.toString()));
  return results;
}

test('a page that needs a login sends visitors to login', () => {
  expect(check(loggedIn(), visitor)).toEqual(['/login']);
});

test('a page that needs a login opens for every role', () => {
  expect(check(loggedIn(), student)).toEqual(['true']);
});

test('a page for other roles sends the user home', () => {
  expect(check(loggedIn(['admin', 'dorm_manager']), student)).toEqual(['/']);
});

test('a page for the role of the user opens', () => {
  expect(check(loggedIn(['student']), student)).toEqual(['true']);
});

test('the login page is only for visitors', () => {
  expect(check(visitorOnly, visitor)).toEqual(['true']);
  TestBed.resetTestingModule();
  expect(check(visitorOnly, student)).toEqual(['/']);
});

test('waits for the first answer from the server', () => {
  const results = check(loggedIn(), { user: null, status: 'loading' });
  expect(results).toEqual([]);

  TestBed.inject(MockStore).setState({ session: student });
  expect(results).toEqual(['true']);
});
