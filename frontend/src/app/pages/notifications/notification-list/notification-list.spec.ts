import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { testNotification, testReadNotification } from '../../../../testing/notifications';
import { TestPage } from '../../../../testing/page';
import { testUser } from '../../../../testing/users';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { initialNotificationsState } from '../../../state/notifications/notifications.reducer';
import { NotificationList } from './notification-list';

const items = [testNotification, testReadNotification];

async function open(state: object, params: Record<string, string> = {}) {
  const page = await TestPage.open(
    NotificationList,
    [{ provide: ActivatedRoute, useValue: { queryParams: of(params), snapshot: {} } }],
    testUser,
    { notifications: { ...initialNotificationsState, ...state } },
  );
  const navigate = vi.spyOn(page.inject(Router), 'navigate').mockResolvedValue(true);
  vi.spyOn(page.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  return { page, navigate };
}

test('loads the page in the address', async () => {
  const { page, navigate } = await open({ list: { items, total: 60, unread: 1 } }, { page: '2' });
  const load = (number: number) =>
    NotificationsActions.load({ paging: { page: number, pageSize: 25 } });
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(load(2));

  await (await page.loader.getHarness(MatPaginatorHarness)).goToNextPage();
  expect(navigate).toHaveBeenCalledExactlyOnceWith([], {
    queryParams: { page: '3' },
    replaceUrl: true,
  });
});

test('a wrong address opens the first page', async () => {
  const { page } = await open({}, { page: 'x' });

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    NotificationsActions.load({ paging: { page: 1, pageSize: 25 } }),
  );
});

test('opening an unread one marks it as read', async () => {
  const { page } = await open({ list: { items, total: 2, unread: 1 } });
  expect(page.count('li')).toBe(2);
  expect(page.count('li.unread')).toBe(1);
  expect(page.count('a[href="/reports/20"]')).toBe(1);

  page.dispatch.mockClear();
  page.follow('Broken chair');
  expect(page.dispatch).not.toHaveBeenCalled();
  page.follow('Leaking tap');
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    NotificationsActions.markAsRead({ id: '40' }),
  );
});

test('marks all as read up to the newest one shown', async () => {
  const { page } = await open({ list: { items, total: 2, unread: 1 } });
  await page.click('Mark all as read');

  expect(page.dispatch).toHaveBeenLastCalledWith(
    NotificationsActions.markAllAsRead({ until: testNotification.createdAt }),
  );
});

test('all can be marked as read only from the first page', async () => {
  const other = await open({ list: { items, total: 60, unread: 1 } }, { page: '2' });
  expect(other.page.text).not.toContain('Mark all as read');
});

test('says when there are none', async () => {
  const { page } = await open({ list: { items: [], total: 0, unread: 0 } });

  expect(page.text).toContain('You have no notifications.');
  expect(page.text).not.toContain('Mark all as read');
  expect(page.count('mat-paginator')).toBe(0);
});

test('an error is shown above the earlier list', async () => {
  const error = { key: 'errors.OFFLINE', params: {} };
  const { page } = await open({ list: { items, total: 2, unread: 1 }, error });

  expect(page.text).toContain('The server cannot be reached.');
  expect(page.text).toContain('Leaking tap');
});
