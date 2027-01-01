import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatTabLinkHarness } from '@angular/material/tabs/testing';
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
  const { page, navigate } = await open(
    { list: { items: [testReport], total: 60 } },
    { view: 'waiting' },
  );

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    ReportsActions.loadList({ query: { view: 'waiting', page: 1, pageSize: 25 } }),
  );
  expect(page.text).toContain('Leaking tap');

  await (await page.loader.getHarness(MatPaginatorHarness)).goToNextPage();
  expect(navigate).toHaveBeenCalledExactlyOnceWith([], {
    queryParams: { view: 'waiting', page: '2' },
    replaceUrl: true,
  });
});

test('loads the list again when a notification arrives', async () => {
  const { page } = await open({}, { view: 'earlier', page: '2' });
  page.actions.next(NotificationsActions.received({ message: testMessage }));
  page.actions.next(NotificationsActions.reconnected());

  const load = ReportsActions.loadList({ query: { view: 'earlier', page: 2, pageSize: 25 } });
  expect(page.dispatch.mock.calls).toEqual([[load], [load], [load]]);
});

test('ignores a wrong address', async () => {
  const { page } = await open({}, { page: 'x', view: 'all' });

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    ReportsActions.loadList({ query: { view: 'current', page: 1, pageSize: 25 } }),
  );
});

test.each([
  [{}, 'You have no unfinished jobs.'],
  [{ view: 'waiting' }, 'No reports are waiting for you.'],
  [{ view: 'earlier' }, 'You have no earlier jobs.'],
])('says when a tab is empty', async (params, text) => {
  const { page } = await open({ list: { items: [], total: 0 } }, params);

  expect(page.text).toContain(text);
  expect(page.count('mat-paginator')).toBe(0);
});

test('each tab has its own address, which starts with the first page', async () => {
  const { page } = await open({}, { view: 'earlier', page: '3' });
  const tabs = await page.loader.getAllHarnesses(MatTabLinkHarness);

  expect(await Promise.all(tabs.map((tab) => tab.getLabel()))).toEqual([
    'Current',
    'Waiting',
    'Earlier',
  ]);
  expect(await Promise.all(tabs.map((tab) => tab.isActive()))).toEqual([false, false, true]);
  expect(page.addresses).toEqual(['/', '/?view=waiting', '/?view=earlier']);
});

test('says when the list could not be loaded', async () => {
  const { page } = await open({ listError: { key: 'errors.OFFLINE', params: {} } });

  expect(page.text).toContain('The server cannot be reached.');
});
