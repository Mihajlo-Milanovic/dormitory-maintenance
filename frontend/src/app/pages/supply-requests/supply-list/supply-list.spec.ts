import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { ActivatedRoute, Router } from '@angular/router';
import type { SupplyRequestInList } from '@dormitory/shared';
import { BehaviorSubject, of } from 'rxjs';
import { testMessage } from '../../../../testing/notifications';
import { TestPage } from '../../../../testing/page';
import { testSupplyRequestInList } from '../../../../testing/reports';
import { testManager } from '../../../../testing/users';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { SupplyRequestsActions } from '../../../state/supply-requests/supply-requests.actions';
import { initialSupplyRequestsState } from '../../../state/supply-requests/supply-requests.reducer';
import { SupplyList } from './supply-list';

const openDialog = vi.fn();
const navigate = vi.spyOn(Router.prototype, 'navigate').mockResolvedValue(true);
const ordered: SupplyRequestInList = {
  ...testSupplyRequestInList,
  status: 'ordered',
  expectedAt: '2027-02-01',
};

function open(items: SupplyRequestInList[], total = items.length, params: object = {}) {
  openDialog.mockReset();
  navigate.mockClear();
  return TestPage.open(
    SupplyList,
    [
      { provide: ActivatedRoute, useValue: { queryParams: new BehaviorSubject(params) } },
      { provide: MatDialog, useValue: { open: openDialog } },
    ],
    testManager,
    { supplyRequests: { ...initialSupplyRequestsState, list: { items, total } } },
  );
}

const answerDialog = (answer?: unknown) =>
  openDialog.mockReturnValue({ afterClosed: () => of(answer) });
const buttons = (page: TestPage<SupplyList>) => page.controls.filter((text) => text).slice(0, 4);

test('shows what is needed and where, and loads again when something arrives', async () => {
  const page = await open([testSupplyRequestInList]);
  const query = { page: 1, pageSize: 25 };
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(SupplyRequestsActions.loadList({ query }));
  for (const text of ['Leaking tap', 'Room 204', 'Medium', 'Washer', 'The blue one']) {
    expect(page.text).toContain(text);
  }

  page.actions.next(NotificationsActions.received({ message: testMessage }));
  expect(page.dispatch).toHaveBeenLastCalledWith(SupplyRequestsActions.reloadList());
});

test('a new request is ordered', async () => {
  const page = await open([testSupplyRequestInList]);
  expect(buttons(page).slice(0, 3)).toEqual(['Leaking tap', 'Order', 'Reject']);
  answerDialog(undefined);
  await page.click('Order');
  expect(page.dispatch).toHaveBeenCalledTimes(1); // only loading

  answerDialog('2027-02-01');
  await page.click('Order');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    SupplyRequestsActions.order({ id: '50', expectedAt: '2027-02-01' }),
  );
});

test('an ordered request is delivered, or its date changes', async () => {
  const page = await open([ordered]);
  expect(buttons(page)).toEqual(['Leaking tap', 'Mark as delivered', 'Change the date', 'Reject']);
  answerDialog('2027-02-03');
  await page.click('Change the date');
  expect(openDialog.mock.lastCall?.[1]).toMatchObject({ data: '2027-02-01' });
  expect(page.dispatch).toHaveBeenLastCalledWith(
    SupplyRequestsActions.order({ id: '50', expectedAt: '2027-02-03' }),
  );

  answerDialog(false);
  await page.click('Mark as delivered');
  expect(page.dispatch).toHaveBeenCalledTimes(2);
  answerDialog(true);
  await page.click('Mark as delivered');
  expect(page.dispatch).toHaveBeenLastCalledWith(SupplyRequestsActions.deliver({ id: '50' }));
});

test('a rejection needs a reason', async () => {
  const page = await open([ordered]);
  answerDialog({ choice: '', comment: 'Too expensive' });
  await page.click('Reject');

  expect(openDialog.mock.lastCall?.[1]).toMatchObject({ data: { commentRequired: true } });
  expect(page.dispatch).toHaveBeenLastCalledWith(
    SupplyRequestsActions.reject({ id: '50', reason: 'Too expensive' }),
  );
});

test('the page is in the address', async () => {
  const page = await open([ordered], 60, { page: '2' });
  await (await page.loader.getHarness(MatPaginatorHarness)).goToNextPage();

  expect(navigate).toHaveBeenLastCalledWith([], { queryParams: { page: '3' }, replaceUrl: true });
});

test('leaves a page that has become empty', async () => {
  await open([], 25, { page: '2' });

  expect(navigate).toHaveBeenCalledExactlyOnceWith([], { queryParams: {}, replaceUrl: true });
});

test('says when there is nothing to order', async () => {
  expect((await open([])).text).toContain('There are no open supply requests.');
});
