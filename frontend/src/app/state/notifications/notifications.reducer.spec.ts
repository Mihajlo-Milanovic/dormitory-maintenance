import type { NotificationList } from '@dormitory/shared';
import {
  testMessage,
  testNotification,
  testReadNotification,
} from '../../../testing/notifications';
import { NotificationsActions } from './notifications.actions';
import {
  initialNotificationsState,
  notificationsReducer,
  type NotificationsState,
} from './notifications.reducer';

const list: NotificationList = { items: [testReadNotification], total: 1, unread: 0 };
const loaded: NotificationsState = { ...initialNotificationsState, list };
const received = NotificationsActions.received({ message: testMessage });

test('the earlier list stays while loading and after a failure', () => {
  const loading = notificationsReducer(loaded, NotificationsActions.reload());
  expect(loading).toEqual({ ...loaded, loading: true });

  const error = { key: 'errors.OFFLINE', params: {} };
  expect(notificationsReducer(loading, NotificationsActions.loadFailed({ error }))).toEqual({
    ...loaded,
    error,
  });
});

test('reloading keeps the page that was opened last', () => {
  const paging = { page: 3, pageSize: 25 };
  const opened = notificationsReducer(loaded, NotificationsActions.load({ paging }));

  expect(notificationsReducer(opened, NotificationsActions.reload()).paging).toEqual(paging);
});

test('a new one is added on top of the first page', () => {
  expect(notificationsReducer(loaded, received).list).toEqual({
    items: [testNotification, testReadNotification],
    total: 2,
    unread: 1,
  });

  const small = { ...loaded, paging: { page: 1, pageSize: 1 } };
  expect(notificationsReducer(small, received).list?.items).toEqual([testNotification]);
});

test('another page only gets the new numbers', () => {
  const second = { ...loaded, paging: { page: 2, pageSize: 25 } };

  expect(notificationsReducer(second, received).list).toEqual({ ...list, total: 2, unread: 1 });
});

test('one that is already in the list is not added twice', () => {
  const once = notificationsReducer(loaded, received);

  expect(notificationsReducer(once, received)).toEqual(once);
});

test('nothing is shown until the first list is loaded', () => {
  expect(notificationsReducer(initialNotificationsState, received).list).toBeNull();
});
