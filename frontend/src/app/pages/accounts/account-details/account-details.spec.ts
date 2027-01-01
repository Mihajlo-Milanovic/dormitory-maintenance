import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { Account, Me } from '@dormitory/shared';
import { of } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import {
  testAccount,
  testAdmin,
  testDormManager,
  testManager,
  testStudent,
} from '../../../../testing/users';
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

const answerDialog = (answer: boolean | string | undefined) =>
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
  expect(openDialog.mock.lastCall?.[1]).toMatchObject({
    data: { text: 'accounts.deactivateText' },
  });

  answerDialog(true);
  await page.click('Deactivate');
  expect(page.dispatch).toHaveBeenLastCalledWith(AccountsActions.deactivate({ id: '10' }));
});

test('says before deactivating what happens with unfinished jobs', async () => {
  const page = await open({ ...testAccount, unfinishedJobs: 3 });
  expect(page.text).toMatch(/Unfinished jobs\s*3/);
  answerDialog(undefined);
  await page.click('Deactivate');
  expect(openDialog.mock.lastCall?.[1]).toMatchObject({
    data: {
      text: 'accounts.deactivateWithJobsText',
      params: { name: 'Dragan Domarić', count: 3 },
    },
  });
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

describe('a student', () => {
  test('is moved after a room is chosen', async () => {
    const page = await open(testStudent, testDormManager);
    expect(page.text).toContain('204');
    expect(page.controls).toEqual(['All accounts', '204', 'Edit', 'Deactivate', 'Move']);

    answerDialog(undefined);
    await page.click('Move');
    expect(page.dispatch).toHaveBeenCalledTimes(1); // only loading

    answerDialog('other');
    await page.click('Move');
    expect(openDialog.mock.lastCall?.[1]).toMatchObject({
      data: { currentRoomId: testStudent.room?.id },
    });
    expect(page.dispatch).toHaveBeenLastCalledWith(
      AccountsActions.move({ id: '11', roomId: 'other' }),
    );
  });

  test('needs a room when reactivated', async () => {
    const student: Account = { ...testStudent, status: 'deactivated', room: null };
    const page = await open(student, testDormManager);
    expect(page.controls).toEqual(['All accounts', 'Edit', 'Reactivate']);

    answerDialog(undefined);
    await page.click('Reactivate');
    expect(page.dispatch).toHaveBeenCalledTimes(1);

    answerDialog('other');
    await page.click('Reactivate');
    expect(page.dispatch).toHaveBeenLastCalledWith(
      AccountsActions.reactivate({ id: '11', roomId: 'other' }),
    );
  });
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
