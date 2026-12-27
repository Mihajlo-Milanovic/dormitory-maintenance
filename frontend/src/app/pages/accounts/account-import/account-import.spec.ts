import type { ImportError } from '@dormitory/shared';
import { MockStore } from '@ngrx/store/testing';
import { TestPage } from '../../../../testing/page';
import { testDormManager } from '../../../../testing/users';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import { initialAccountsState } from '../../../state/accounts/accounts.reducer';
import { AccountImport } from './account-import';

const stateWith = (state: object) => ({ accounts: { ...initialAccountsState, ...state } });
const open = (state: object = {}) =>
  TestPage.open(AccountImport, [], testDormManager, stateWith(state));
const failure = (...errors: ImportError[]) => ({
  importFailure: { text: { key: 'errors.IMPORT_INVALID', params: {} }, errors },
});

const file = new File(['firstName'], 'students.csv');

test('explains the file and sends it after it is chosen', async () => {
  const page = await open();
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(AccountsActions.openImport());
  expect(page.text).toContain('firstName, lastName, email, roomNumber');
  expect(page.controls).toEqual(['All accounts', 'Download an example file', 'Choose a file']);

  await page.chooseFile(file);
  expect(page.text).toContain('students.csv');
  await page.click('Import');
  expect(page.dispatch).toHaveBeenLastCalledWith(AccountsActions.import({ file }));

  // The corrected file has to be chosen again.
  expect(page.controls).not.toContain('Import');
});

test('no other file can be chosen during an import', async () => {
  const page = await open({ importing: true });

  expect(page.count('mat-progress-bar')).toBe(1);
  expect(page.count('button[disabled]')).toBe(1);
});

test('lists what is wrong in each row', async () => {
  const page = await open(
    failure(
      { row: 12, column: 'roomNumber', code: 'ROOM_NOT_FOUND' },
      { row: 40, column: 'email', code: 'REQUIRED' },
    ),
  );

  expect(page.text).toContain('The file contains errors. Nothing was imported.');
  expect(page.text).toContain('12roomNumberThis room does not exist.');
  expect(page.text).toContain('40emailThis field is required.');
  expect(page.count('tbody tr')).toBe(2);
});

test('says what is wrong with the whole file', async () => {
  const page = await open(failure({ row: null, column: 'email', code: 'COLUMN_MISSING' }));

  expect(page.text).toContain('The column email is missing.');
  expect(page.count('table')).toBe(0);
});

test('other errors do not ask for another file', async () => {
  const text = { key: 'errors.OFFLINE', params: {} };
  const page = await open({ importFailure: { text, errors: [] } });

  expect(page.text).toContain('The server cannot be reached.');
  expect(page.text).not.toContain('Correct the file');
});

test('after an import, links to the accounts whose email was not sent', async () => {
  const page = await open();
  page.inject(MockStore).setState(stateWith({ importResult: { created: 1 } }));
  await page.settle();

  expect(page.text).toContain('1 student was imported.');
  expect(page.controls).toEqual(['All accounts', 'Accounts whose email was not sent']);
  expect(page.count('a[href="/accounts?emailNotSent=true"]')).toBe(1);
});
