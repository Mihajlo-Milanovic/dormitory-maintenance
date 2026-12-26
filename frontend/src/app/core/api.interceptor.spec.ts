import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Me } from '@dormitory/shared';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { testUser } from '../../testing/users';
import { apiInterceptor } from './api.interceptor';
import { SessionActions } from './session/session.actions';

function requestRefusedWith(code: string, user: Me | null) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([apiInterceptor])),
      provideHttpClientTesting(),
      provideMockStore({ initialState: { session: { user, status: 'ready' } } }),
    ],
  });
  const dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');
  const onError = vi.fn();

  TestBed.inject(HttpClient).get('/api/rooms').subscribe({ error: onError });
  TestBed.inject(HttpTestingController)
    .expectOne('/api/rooms')
    .flush({ code }, { status: 401, statusText: code });

  // The page that sent the request always gets the error too.
  expect(onError).toHaveBeenCalledOnce();
  return dispatch;
}

test('ends the session when it is no longer valid', () => {
  expect(requestRefusedWith('NOT_LOGGED_IN', testUser)).toHaveBeenCalledExactlyOnceWith(
    SessionActions.ended(),
  );
});

test('does nothing when nobody was logged in', () => {
  expect(requestRefusedWith('NOT_LOGGED_IN', null)).not.toHaveBeenCalled();
});

test('does nothing after other errors', () => {
  expect(requestRefusedWith('FORBIDDEN', testUser)).not.toHaveBeenCalled();
});
