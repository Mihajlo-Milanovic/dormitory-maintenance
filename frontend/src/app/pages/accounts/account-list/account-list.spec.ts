import { BreakpointObserver } from '@angular/cdk/layout';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { ActivatedRoute, Router } from '@angular/router';
import type { Me } from '@dormitory/shared';
import { BehaviorSubject, of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testAccount, testAdmin, testDormManager, testManager } from '../../../../testing/users';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import { initialAccountsState } from '../../../state/accounts/accounts.reducer';
import { AccountList } from './account-list';

const list = { items: [testAccount], total: 60 };

async function open(
  options: { user?: Me; params?: Record<string, string>; narrow?: boolean; state?: object } = {},
) {
  const { user = testAdmin, params = {}, narrow = false, state = { list } } = options;
  const queryParams = new BehaviorSubject(params);
  const page = await TestPage.open(
    AccountList,
    [
      { provide: ActivatedRoute, useValue: { queryParams } },
      { provide: BreakpointObserver, useValue: { observe: () => of({ matches: narrow }) } },
    ],
    user,
    { accounts: { ...initialAccountsState, ...state } },
  );
  const navigate = vi.spyOn(page.inject(Router), 'navigate').mockResolvedValue(true);
  return { page, navigate, queryParams };
}

const address = (queryParams: object) => [[], { queryParams, replaceUrl: true }];

test('loads what the address asks for, also after it changes', async () => {
  const { page, queryParams } = await open({ params: { page: '2', emailNotSent: 'true' } });
  expect(page.dispatch).toHaveBeenLastCalledWith(
    AccountsActions.loadList({ query: { page: 2, pageSize: 25, emailNotSent: true } }),
  );

  queryParams.next({ page: 'x' });
  await page.settle();
  expect(page.dispatch).toHaveBeenLastCalledWith(
    AccountsActions.loadList({ query: { page: 1, pageSize: 25 } }),
  );
});

test.each([false, true])('shows the accounts, on a phone: %s', async (narrow) => {
  const { page } = await open({ narrow });

  expect(page.text).toContain('Dragan Domarić');
  expect(page.text).toContain('dragan@dorm.test');
  expect(page.text).toContain('Active');
  expect(page.count('table')).toBe(narrow ? 0 : 1);
  expect(page.count('.cards li')).toBe(narrow ? 1 : 0);
});

test('only whoever manages several roles sees them', async () => {
  const { page } = await open();
  expect(await page.loader.getAllHarnesses(MatSelectHarness.with({ label: 'Role' }))).toHaveLength(
    1,
  );
});

test('only the dorm manager can import', async () => {
  const { page } = await open({ user: testDormManager });
  expect(page.controls.slice(0, 2)).toEqual(['Import students', 'New account']);
});

test('others cannot import', async () => {
  const { page } = await open();
  expect(page.controls).not.toContain('Import students');
});

test('a janitor supervisor sees no roles', async () => {
  const { page } = await open({ user: testManager });
  expect(await page.loader.getAllHarnesses(MatSelectHarness.with({ label: 'Role' }))).toEqual([]);
  expect(page.controls).toContain('New account');
});

test('filters start again from the first page and keep the other filters', async () => {
  const { page, navigate } = await open({ params: { page: '3', search: 'ana ' } });

  const status = await page.loader.getHarness(MatSelectHarness.with({ label: 'Status' }));
  await status.clickOptions({ text: 'Deactivated' });
  expect(navigate.mock.lastCall).toEqual(address({ search: 'ana ', status: 'deactivated' }));

  await (await page.loader.getHarness(MatCheckboxHarness)).check();
  expect(navigate.mock.lastCall).toEqual(address({ search: 'ana ', emailNotSent: 'true' }));

  await (await page.loader.getHarness(MatPaginatorHarness)).goToPreviousPage();
  expect(navigate.mock.lastCall).toEqual(address({ search: 'ana ', page: '2' }));
});

test('searches after a short pause in typing', async () => {
  const { page, navigate } = await open();
  page.type('input[type=search]', 'a');
  page.type('input[type=search]', 'an');
  expect(navigate).not.toHaveBeenCalled();

  await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(navigate.mock.calls).toEqual([address({ search: 'an' })]);
});

test('says when nothing was found or the list could not be loaded', async () => {
  const { page } = await open({ state: { list: { items: [], total: 0 } } });
  expect(page.text).toContain('No accounts were found.');
  expect(page.count('mat-paginator')).toBe(0);
});

test('says when the list could not be loaded', async () => {
  const { page } = await open({ state: { listError: { key: 'errors.OFFLINE', params: {} } } });

  expect(page.text).toContain('The server cannot be reached.');
});
