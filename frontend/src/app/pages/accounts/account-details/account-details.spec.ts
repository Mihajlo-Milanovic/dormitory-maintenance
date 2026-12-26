import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { Account, Me } from '@dormitory/shared';
import { of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import { testAccount, testAdmin, testManager } from '../../../../testing/users';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import { initialAccountsState } from '../../../state/accounts/accounts.reducer';
import { AccountDetails } from './account-details';

const openDialog = vi.fn();

function open(account: Account | null, user: Me = testManager, state: object = {}) {
  openDialog.mockClear();
  return TestPage.open(
    AccountDetails,
    [
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ id: '10' }) } },
      },
      { provide: MatDialog, useValue: { open: openDialog } },
    ],
    user,
    { accounts: { ...initialAccountsState, account, ...state } },
  );
}

const answerDialog = (answer: boolean | undefined) =>
  openDialog.mockReturnValue({ afterClosed: () => of(answer) });

test('loads and shows the account', async () => {
  const page = await open(testAccount);

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(AccountsActions.loadAccount({ id: '10' }));
  expect(page.text).toContain('Dragan Domarić');
  expect(page.text.replace(/\s+/g, ' ')).toContain('Plumbing, Heating');
  expect(page.text).toContain('26 December 2026');
  expect(page.controls).toEqual(['All accounts', 'Edit', 'Deactivate']);
});

test('deactivates only after confirmation', async () => {
  const page = await open(testAccount);
  answerDialog(undefined);
  await page.click('Deactivate');
  expect(page.dispatch).toHaveBeenCalledTimes(1); // only loading

  answerDialog(true);
  await page.click('Deactivate');
  expect(page.dispatch).toHaveBeenLastCalledWith(AccountsActions.deactivate({ id: '10' }));
});

test('reactivates a deactivated account', async () => {
  const page = await open({ ...testAccount, status: 'deactivated' });
  expect(page.controls).toEqual(['All accounts', 'Edit', 'Reactivate']);

  await page.click('Reactivate');
  expect(page.dispatch).toHaveBeenLastCalledWith(AccountsActions.reactivate({ id: '10' }));
});

test('administrators cannot deactivate themselves', async () => {
  const page = await open({ ...testAccount, id: testAdmin.id, role: 'admin' }, testAdmin);

  expect(page.controls).toEqual(['All accounts', 'Edit']);
});

test('a student cannot be reactivated until there are rooms', async () => {
  const student: Account = { ...testAccount, role: 'student', status: 'deactivated' };
  const page = await open(student, { ...testManager, role: 'dorm_manager' });

  expect(page.controls).toEqual(['All accounts', 'Edit']);
});

test('explains what to do when the email was not sent', async () => {
  const page = await open({ ...testAccount, status: 'not_activated', emailNotSent: true });

  expect(page.text).toContain('Dragan can request a new link by trying to log in.');
});

test('says when the account does not exist', async () => {
  const accountError = { key: 'errors.NOT_FOUND', params: {} };
  const page = await open(null, testManager, { accountError });

  expect(page.text).toContain('This no longer exists or you do not have access to it.');
  expect(page.controls).toEqual(['All accounts']);
});
