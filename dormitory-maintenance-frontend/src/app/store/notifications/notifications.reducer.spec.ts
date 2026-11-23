import { notificationsReducer } from './notifications.reducer';
import { NotificationsActions } from './notifications.actions';
import { initialNotificationsState } from './notifications.state';
import { AppNotification } from '@models/notification.model';

describe('notificationsReducer', () => {
  const n = (overrides: Partial<AppNotification> = {}): AppNotification => ({
    id: '1',
    userId: 'a',
    type: 'report.created',
    title: 'Report',
    message: 'Created',
    isRead: false,
    createdAt: '2026-10-20T00:00:00Z',
    ...overrides,
  });

  it('starts session and resets items for new user', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n()] };
    const state = notificationsReducer(prev, NotificationsActions.sessionStarted({ userId: 'b' }));
    expect(state).toEqual({ ...initialNotificationsState, activeUserId: 'b' });
  });

  it('keeps state when session starts for same user', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n()] };
    const state = notificationsReducer(prev, NotificationsActions.sessionStarted({ userId: 'a' }));
    expect(state).toBe(prev);
  });

  it('ends session to initial state', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n()], loading: true };
    const state = notificationsReducer(prev, NotificationsActions.sessionEnded());
    expect(state).toEqual(initialNotificationsState);
  });

  it('merges load success, deduplicates and preserves read state', () => {
    const prev = {
      ...initialNotificationsState,
      activeUserId: 'a',
      loading: true,
      items: [n({ id: '1', isRead: false }), n({ id: '2', isRead: false })],
    };
    const state = notificationsReducer(
      prev,
      NotificationsActions.loadSucceeded({
        userId: 'a',
        notifications: [n({ id: '1', isRead: true }), n({ id: '3', createdAt: '2026-10-21T00:00:00Z' })],
      }),
    );

    expect(state.loading).toBe(false);
    expect(state.items.map((i) => i.id)).toEqual(['3', '1', '2']);
    expect(state.items.find((i) => i.id === '1')?.isRead).toBe(true);
  });

  it('ignores stale load results for other users', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n()], loading: true };
    const state = notificationsReducer(
      prev,
      NotificationsActions.loadSucceeded({ userId: 'b', notifications: [n({ id: 'x', userId: 'b' })] }),
    );
    expect(state).toEqual(prev);
  });

  it('keeps items and stores error on load failure for active user', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n()], loading: true };
    const state = notificationsReducer(
      prev,
      NotificationsActions.loadFailed({ userId: 'a', error: 'offline' }),
    );
    expect(state.items).toEqual([n()]);
    expect(state.loading).toBe(false);
    expect(state.error).toBe('offline');
  });

  it('merges realtime message for active user and ignores foreign user', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n()] };
    const same = notificationsReducer(
      prev,
      NotificationsActions.realtimeMessageReceived({ notification: n({ id: '2', createdAt: '2026-10-21T00:00:00Z' }) }),
    );
    expect(same.items.map((i) => i.id)).toEqual(['2', '1']);

    const ignored = notificationsReducer(
      prev,
      NotificationsActions.realtimeMessageReceived({ notification: n({ id: 'x', userId: 'b' }) }),
    );
    expect(ignored).toBe(prev);
  });

  it('merges persisted mark-as-read result and ignores foreign result', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n({ isRead: false })] };
    const state = notificationsReducer(
      prev,
      NotificationsActions.markAsReadSucceeded({ notification: n({ isRead: true }) }),
    );
    expect(state.items[0].isRead).toBe(true);

    const ignored = notificationsReducer(
      prev,
      NotificationsActions.markAsReadSucceeded({ notification: n({ userId: 'b', isRead: true }) }),
    );
    expect(ignored).toBe(prev);
  });

  it('merges mark-all-as-read persisted results', () => {
    const prev = {
      ...initialNotificationsState,
      activeUserId: 'a',
      items: [n({ id: '1', isRead: false }), n({ id: '2', isRead: false })],
    };
    const state = notificationsReducer(
      prev,
      NotificationsActions.markAllAsReadSucceeded({
        notifications: [n({ id: '1', isRead: true }), n({ id: '2', isRead: true })],
      }),
    );
    expect(state.items.every((i) => i.isRead)).toBe(true);
  });

  it('stores mark errors without mutating read state', () => {
    const prev = { ...initialNotificationsState, activeUserId: 'a', items: [n({ isRead: false })] };
    const readFail = notificationsReducer(prev, NotificationsActions.markAsReadFailed({ id: '1', error: 'fail' }));
    expect(readFail.items[0].isRead).toBe(false);
    expect(readFail.error).toBe('fail');

    const allFail = notificationsReducer(prev, NotificationsActions.markAllAsReadFailed({ error: 'fail2' }));
    expect(allFail.items[0].isRead).toBe(false);
    expect(allFail.error).toBe('fail2');
  });
});
