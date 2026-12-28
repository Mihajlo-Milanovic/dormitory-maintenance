import { BreakpointObserver } from '@angular/cdk/layout';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { ActivatedRoute, Router } from '@angular/router';
import type { ReportView } from '@dormitory/shared';
import { BehaviorSubject, of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testReport } from '../../../../testing/reports';
import { testManager } from '../../../../testing/users';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { ReportsActions } from '../../../state/reports/reports.actions';
import { initialReportsState } from '../../../state/reports/reports.reducer';
import { ReportList } from './report-list';

const list = { items: [testReport], total: 60 };

async function open(
  options: {
    view?: ReportView;
    params?: Record<string, string>;
    narrow?: boolean;
    state?: object;
  } = {},
) {
  const { view = 'all', params = {}, narrow = false, state = { list } } = options;
  const queryParams = new BehaviorSubject(params);
  const page = await TestPage.open(
    ReportList,
    [
      { provide: ActivatedRoute, useValue: { queryParams, snapshot: { data: { view } } } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: narrow }) } },
    ],
    testManager,
    { reports: { ...initialReportsState, ...state } },
  );
  const navigate = vi.spyOn(page.inject(Router), 'navigate').mockResolvedValue(true);
  const select = (label: string) => page.loader.getHarness(MatSelectHarness.with({ label }));
  return { page, navigate, queryParams, select };
}

const address = (queryParams: object) => [[], { queryParams, replaceUrl: true }];
const start = { page: 1, pageSize: 25 };

test('loads what the address asks for, also after it changes', async () => {
  const { page, queryParams } = await open({ params: { page: '2', status: 'waiting,paused' } });
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.loadList({
      query: { view: 'all', page: 2, pageSize: 25, status: ['waiting', 'paused'] },
    }),
  );

  queryParams.next({ status: 'unknown', view: 'own' });
  await page.settle();
  expect(page.dispatch).toHaveBeenLastCalledWith(
    ReportsActions.loadList({ query: { view: 'all', ...start } }),
  );
});

test.each([false, true])('the supervisor sees all reports, on a phone: %s', async (narrow) => {
  const { page } = await open({ narrow });

  expect(page.text).toContain('All reports');
  expect(page.text).toContain('Leaking tap');
  expect(page.text).toContain('Ana Ilić');
  expect(page.count('table')).toBe(narrow ? 0 : 1);
  expect(page.count('app-report-cards')).toBe(narrow ? 1 : 0);
});

test('loads the same page again after the connection was lost', async () => {
  const { page } = await open({ params: { page: '2', category: 'heating' } });
  page.actions.next(NotificationsActions.reconnected());

  expect(page.dispatch).toHaveBeenCalledTimes(2);
  expect(page.dispatch.mock.calls[1]).toEqual(page.dispatch.mock.calls[0]);
});

test('my own reports have no filters', async () => {
  const { page } = await open({ view: 'own' });

  expect(page.text).toContain('My reports');
  expect(page.controls.slice(0, 2)).toEqual(['Report a problem', 'Leaking tap']);
  expect(page.count('.filters')).toBe(0);
  expect(page.count('table')).toBe(0);
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    ReportsActions.loadList({ query: { view: 'own', ...start } }),
  );
});

test('filters start again from the first page and keep the other filters', async () => {
  const { page, navigate, select } = await open({ params: { page: '3', category: 'heating' } });

  await (await select('Status')).clickOptions({ text: 'Finished' });
  expect(navigate.mock.lastCall).toEqual(address({ category: 'heating', status: 'finished' }));

  await (await select('Severity')).clickOptions({ text: 'High' });
  expect(navigate.mock.lastCall).toEqual(address({ category: 'heating', severity: 'high' }));

  await (await select('Category')).clickOptions({ text: 'All' });
  expect(navigate.mock.lastCall).toEqual(address({}));

  await (await page.loader.getHarness(MatPaginatorHarness)).goToPreviousPage();
  expect(navigate.mock.lastCall).toEqual(address({ category: 'heating', page: '2' }));
});

test('several statuses can be chosen, and all of them removed', async () => {
  const { navigate, select } = await open({ params: { status: 'waiting' } });
  const status = await select('Status');

  await status.clickOptions({ text: 'Paused' });
  expect(navigate.mock.lastCall).toEqual(address({ status: 'waiting,paused' }));
  await status.clickOptions({ text: /Waiting$|Paused/ });
  expect(navigate.mock.lastCall).toEqual(address({}));
});

test('says when there are no reports', async () => {
  const empty = { list: { items: [], total: 0 } };
  const { page, queryParams } = await open({ state: empty });
  expect(page.text).toContain('There are no reports.');
  expect(page.count('mat-paginator')).toBe(0);

  queryParams.next({ severity: 'low' });
  await page.settle();
  expect(page.text).toContain('No reports match the filters.');
});

test('says when the list could not be loaded', async () => {
  const { page } = await open({ state: { listError: { key: 'errors.OFFLINE', params: {} } } });

  expect(page.text).toContain('The server cannot be reached.');
});
