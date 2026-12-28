import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testMessage } from '../../../../testing/notifications';
import { testReport } from '../../../../testing/reports';
import { testJanitor } from '../../../../testing/users';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { ReportsActions } from '../../../state/reports/reports.actions';
import { initialReportsState } from '../../../state/reports/reports.reducer';
import { JobList } from './job-list';

async function open(state: object, params: Record<string, string> = {}) {
  const page = await TestPage.open(
    JobList,
    [{ provide: ActivatedRoute, useValue: { queryParams: of(params) } }],
    testJanitor,
    { reports: { ...initialReportsState, ...state } },
  );
  const navigate = vi.spyOn(page.inject(Router), 'navigate').mockResolvedValue(true);
  return { page, navigate };
}

test('shows the waiting reports in pages', async () => {
  const { page, navigate } = await open({ list: { items: [testReport], total: 60 } });

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    ReportsActions.loadList({ query: { view: 'waiting', page: 1, pageSize: 25 } }),
  );
  expect(page.text).toContain('Leaking tap');

  await (await page.loader.getHarness(MatPaginatorHarness)).goToNextPage();
  expect(navigate).toHaveBeenCalledExactlyOnceWith([], {
    queryParams: { page: '2' },
    replaceUrl: true,
  });
});

test('loads the list again when a notification arrives', async () => {
  const { page } = await open({}, { page: '2' });
  page.actions.next(NotificationsActions.received({ message: testMessage }));
  page.actions.next(NotificationsActions.reconnected());

  const load = ReportsActions.loadList({ query: { view: 'waiting', page: 2, pageSize: 25 } });
  expect(page.dispatch.mock.calls).toEqual([[load], [load], [load]]);
});

test('ignores a wrong address', async () => {
  const { page } = await open({}, { page: 'x', view: 'all' });

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    ReportsActions.loadList({ query: { view: 'waiting', page: 1, pageSize: 25 } }),
  );
});

test('says when nothing is waiting', async () => {
  const { page } = await open({ list: { items: [], total: 0 } });

  expect(page.text).toContain('No reports are waiting for you.');
  expect(page.count('mat-paginator')).toBe(0);
});

test('says when the list could not be loaded', async () => {
  const { page } = await open({ listError: { key: 'errors.OFFLINE', params: {} } });

  expect(page.text).toContain('The server cannot be reached.');
});
