import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { Account, Me } from '@dormitory/shared';
import { Actions } from '@ngrx/effects';
import type { Action } from '@ngrx/store';
import { Subject } from 'rxjs';
import { TestPage } from '../../../../testing/page';
import {
  testAccount,
  testAdmin,
  testDormManager,
  testManager,
  testRoom,
  testStudent,
} from '../../../../testing/users';
import type { ServerError } from '../../../core/api-error';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import { initialAccountsState } from '../../../state/accounts/accounts.reducer';
import { initialRoomsState } from '../../../state/rooms/rooms.reducer';
import { AccountForm } from './account-form';

const person = { firstName: 'Iva', lastName: 'Ivić', email: 'iva@dorm.test' };

async function open(user: Me, account?: Account, state: object = {}) {
  const actions = new Subject<Action>();
  const paramMap = convertToParamMap(account ? { id: account.id } : {});
  const page = await TestPage.open(
    AccountForm,
    [
      { provide: Actions, useValue: new Actions(actions) },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap } } },
    ],
    user,
    {
      accounts: { ...initialAccountsState, account: account ?? null, ...state },
      rooms: { ...initialRoomsState, list: [testRoom] },
    },
  );
  const input = (label: string) => page.loader.getHarness(MatInputHarness.with({ label }));
  const fill = async (values: typeof person) => {
    await (await input('First name')).setValue(values.firstName);
    await (await input('Last name')).setValue(values.lastName);
    await (await input('Email')).setValue(values.email);
  };
  const select = (label: string) => page.loader.getHarness(MatSelectHarness.with({ label }));
  return { page, actions, input, fill, select };
}

test('creates an account with the chosen role', async () => {
  const { page, fill, select } = await open(testAdmin);
  const role = await select('Role');
  await role.open();
  const options = await Promise.all((await role.getOptions()).map((option) => option.getText()));
  expect(options).toEqual(['Administrator', 'Dorm manager', 'Janitor supervisor', 'Porter']);
  await role.clickOptions({ text: 'Porter' });
  await fill(person);
  await page.click('Create account');

  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    AccountsActions.create({ data: { role: 'porter', ...person } }),
  );
});

test('a janitor needs a specialization, and the only role is already chosen', async () => {
  const { page, fill, select } = await open(testManager);
  expect(page.text).not.toContain('Role');
  await fill(person);
  await page.click('Create account');
  expect(page.fieldErrors).toEqual(['This field is required.']);
  expect(page.dispatch).not.toHaveBeenCalled();

  await (await select('Specializations')).clickOptions({ text: 'Heating' });
  await page.click('Create account');
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    AccountsActions.create({
      data: { role: 'janitor', ...person, specializations: ['heating'] },
    }),
  );
});

test('a new student needs a room', async () => {
  const { page, fill, input } = await open(testDormManager);
  await fill(person);
  await page.click('Create account');
  expect(page.fieldErrors).toEqual(['This field is required.']);

  await (await input('Room')).setValue('204');
  await page.click('Create account');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    AccountsActions.create({ data: { role: 'student', ...person, roomId: testRoom.id } }),
  );
});

test('the room of an existing student is not changed here', async () => {
  const { page, input } = await open(testDormManager, testStudent);
  expect(page.count('app-room-select')).toBe(0);

  await (await input('Last name')).setValue('Ivić');
  await page.click('Save');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    AccountsActions.update({ id: '11', data: { firstName: 'Dragan', lastName: 'Ivić' } }),
  );
});

test('shows all missing values at once', async () => {
  const { page } = await open(testAdmin);
  await page.click('Create account');

  expect(page.fieldErrors).toEqual(Array(4).fill('This field is required.'));
});

test('shows errors from the server and can be sent again', async () => {
  const { page, fill, actions, select } = await open(testManager);
  await fill(person);
  await (await select('Specializations')).clickOptions({ text: 'Other' });

  async function answer(error: ServerError): Promise<void> {
    await page.click('Create account');
    actions.next(AccountsActions.saveFailed({ error }));
    await page.settle();
  }
  await answer({ text: { key: 'errors.EMAIL_IN_USE', params: {} }, fields: [] });
  expect(page.text).toContain('Another account already uses this email address.');

  await answer({
    text: { key: 'errors.VALIDATION_FAILED', params: {} },
    fields: [{ field: 'email', code: 'EMAIL_INVALID' }],
  });
  expect(page.fieldErrors).toEqual(['Enter a valid email address.']);
  expect(page.text).not.toContain('Another account already uses');
  expect(page.dispatch).toHaveBeenCalledTimes(2);
});

test('the email of an activated account is locked and not sent', async () => {
  const { page, input } = await open(testManager, testAccount);
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    AccountsActions.loadAccount({ id: testAccount.id }),
  );
  const email = await input('Email');
  expect(await email.getValue()).toBe(testAccount.email);
  expect(await email.isDisabled()).toBe(true);
  expect(page.text).toContain('Only the owner can change the email');

  await (await input('First name')).setValue('Drago');
  await page.click('Save');
  expect(page.dispatch).toHaveBeenLastCalledWith(
    AccountsActions.update({
      id: testAccount.id,
      data: {
        firstName: 'Drago',
        lastName: 'Domarić',
        specializations: ['plumbing', 'heating'],
      },
    }),
  );
});

test('the email can be corrected before activation', async () => {
  const account: Account = {
    ...testAccount,
    role: 'porter',
    specializations: null,
    status: 'not_activated',
    activated: false,
  };
  const { page, input } = await open(testAdmin, account);
  await (await input('Email')).setValue('correct@dorm.test');
  await page.click('Save');

  expect(page.dispatch).toHaveBeenLastCalledWith(
    AccountsActions.update({
      id: account.id,
      data: { firstName: 'Dragan', lastName: 'Domarić', email: 'correct@dorm.test' },
    }),
  );
});

test('nothing can be edited until the account is loaded', async () => {
  const { page } = await open(testManager, testAccount, { accountLoading: true });
  expect(page.controls).toEqual([]);
});

test('says when the account does not exist', async () => {
  const accountError = { key: 'errors.NOT_FOUND', params: {} };
  const { page } = await open(testManager, testAccount, { account: null, accountError });

  expect(page.text).toContain('This no longer exists or you do not have access to it.');
  expect(page.controls).toEqual([]);
});
