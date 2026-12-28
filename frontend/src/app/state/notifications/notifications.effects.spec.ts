import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import type { NotificationList } from '@dormitory/shared';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Subject, type Observable } from 'rxjs';
import { testMessage, testReadNotification } from '../../../testing/notifications';
import { provideTestTranslations } from '../../../testing/translations';
import { testUser } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { LiveService, type LiveEvent } from '../../core/live.service';
import { SessionActions } from '../../core/session/session.actions';
import { NotificationsActions } from './notifications.actions';
import * as effects from './notifications.effects';
import { initialNotificationsState } from './notifications.reducer';

const list: NotificationList = { items: [testReadNotification], total: 1, unread: 0 };
const loggedIn = SessionActions.loggedIn({ user: testUser });
const reload = NotificationsActions.reload();
const openSnackBar = vi.fn();
const openLive = vi.fn<() => Observable<LiveEvent>>();

let http: HttpTestingController;
let actions: Subject<Action>;

beforeEach(async () => {
  vi.clearAllMocks();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideTestTranslations(),
      provideMockStore({ initialState: { notifications: initialNotificationsState } }),
      { provide: LiveService, useValue: { open: openLive } },
      { provide: MatSnackBar, useValue: { open: openSnackBar } },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  actions = new Subject();
  await TestBed.inject(LanguageService).use('en');
});

/** Starts an effect and collects what it sends. */
function run(effect: (actions: Actions) => Observable<unknown>): unknown[] {
  const sent: unknown[] = [];
  TestBed.runInInjectionContext(() => effect(new Actions(actions))).subscribe((action) =>
    sent.push(action),
  );
  return sent;
}

function setState(state: object): void {
  const notifications = { ...initialNotificationsState, ...state };
  TestBed.inject(MockStore).setState({ notifications });
}

test('stays connected from login until the session ends', () => {
  const live = new Subject<LiveEvent>();
  openLive.mockReturnValue(live);
  const sent = run(effects.connect);
  expect(openLive).not.toHaveBeenCalled();

  actions.next(loggedIn);
  live.next({ type: 'connected', again: false });
  live.next({ type: 'message', message: testMessage });
  live.next({ type: 'connected', again: true });
  live.next({ type: 'closed' });
  expect(sent).toEqual([
    NotificationsActions.connected(),
    NotificationsActions.received({ message: testMessage }),
    NotificationsActions.reconnected(),
    NotificationsActions.closed(),
  ]);

  actions.next(SessionActions.ended());
  expect(live.observed).toBe(false);
  actions.next(SessionActions.loadSucceeded({ user: testUser }));
  expect(live.observed).toBe(true);
});

test('a connection that cannot start does not stop the next one', () => {
  const log = vi.spyOn(console, 'error').mockReturnValue();
  const live = new Subject<LiveEvent>();
  openLive.mockReturnValueOnce(live);
  const sent = run(effects.connect);
  actions.next(loggedIn);
  live.error(new Error('test'));
  expect(log).toHaveBeenCalledOnce();
  expect(sent).toEqual([]);

  openLive.mockReturnValueOnce(new Subject());
  actions.next(loggedIn);
  expect(openLive).toHaveBeenCalledTimes(2);
});

test('loads after login and whenever something may have been missed', () => {
  const sent = run(effects.loadMissed);
  const reasons = [
    loggedIn,
    SessionActions.loadSucceeded({ user: testUser }),
    NotificationsActions.connected(),
    NotificationsActions.reconnected(),
    NotificationsActions.closed(),
  ];
  reasons.forEach((action) => {
    actions.next(action);
  });
  actions.next(NotificationsActions.received({ message: testMessage }));

  expect(sent).toEqual(reasons.map(() => reload));
});

test('loads again when a notification arrives before the list', () => {
  const sent = run(effects.loadAgain);
  const received = NotificationsActions.received({ message: testMessage });

  setState({ list, loading: false });
  actions.next(received);
  expect(sent).toEqual([]);

  setState({ list, loading: true });
  actions.next(received);
  setState({ list: null, loading: false });
  actions.next(received);
  expect(sent).toEqual([reload, reload]);
});

test('loads the page that is open, and only the newest answer counts', () => {
  const sent = run(effects.load);
  actions.next(reload);
  const first = http.expectOne('/api/notifications');
  setState({ paging: { page: 2, pageSize: 25 } });
  actions.next(reload);
  expect(first.cancelled).toBe(true);

  http.expectOne('/api/notifications?page=2').flush(list);
  expect(sent).toEqual([NotificationsActions.loaded({ list })]);

  actions.next(reload);
  http.expectOne('/api/notifications?page=2').error(new ProgressEvent('error'));
  expect(sent[1]).toEqual(
    NotificationsActions.loadFailed({ error: { key: 'errors.OFFLINE', params: {} } }),
  );
});

test('an answer that arrives after logging out is ignored', () => {
  const sent = run(effects.load);
  actions.next(reload);
  const request = http.expectOne('/api/notifications');
  actions.next(SessionActions.ended());

  expect(request.cancelled).toBe(true);
  expect(sent).toEqual([]);
});

test('marking one as read loads the list again, and a failure is not shown', () => {
  const sent = run(effects.markAsRead);
  actions.next(NotificationsActions.markAsRead({ id: '40' }));
  http.expectOne({ url: '/api/notifications/40/read', method: 'POST' }).flush(null);
  expect(sent).toEqual([reload]);

  actions.next(NotificationsActions.markAsRead({ id: '41' }));
  http.expectOne('/api/notifications/41/read').error(new ProgressEvent('error'));
  expect(sent).toEqual([reload]);
});

test('marking all as read says up to when, and shows an error', () => {
  const sent = run(effects.markAllAsRead);
  run(effects.showError);
  const until = '2026-12-28T10:00:00.000Z';
  actions.next(NotificationsActions.markAllAsRead({ until }));
  const request = http.expectOne({ url: '/api/notifications/read-all', method: 'POST' });
  expect(request.request.body).toEqual({ until });
  request.flush(null);
  expect(sent).toEqual([reload]);

  actions.next(NotificationsActions.markAllAsRead({ until }));
  http.expectOne('/api/notifications/read-all').error(new ProgressEvent('error'));
  const failed = NotificationsActions.markAllFailed({
    error: { key: 'errors.OFFLINE', params: {} },
  });
  expect(sent[1]).toEqual(failed);
  actions.next(failed);
  expect(openSnackBar.mock.lastCall?.[0]).toBe(
    'The server cannot be reached. Check your connection and try again.',
  );
});
