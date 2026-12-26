import { testAccount } from '../../../testing/users';
import { AccountsActions } from './accounts.actions';
import { accountsReducer, initialAccountsState as start } from './accounts.reducer';

const list = { items: [testAccount], total: 1 };
const error = { key: 'errors.NOT_FOUND', params: {} };
const query = { page: 1, pageSize: 25 };

test('the earlier list stays visible while the next one is loading', () => {
  const before = accountsReducer(start, AccountsActions.listLoaded({ list }));
  const loading = accountsReducer(before, AccountsActions.loadList({ query }));
  expect(loading).toMatchObject({ list, listLoading: true });

  expect(accountsReducer(loading, AccountsActions.loadListFailed({ error }))).toMatchObject({
    list: null,
    listLoading: false,
    listError: error,
  });
});

test('another account is never shown while one is loading', () => {
  const before = accountsReducer(start, AccountsActions.accountLoaded({ account: testAccount }));

  const same = accountsReducer(before, AccountsActions.loadAccount({ id: testAccount.id }));
  expect(same).toMatchObject({ account: testAccount, accountLoading: true });

  const other = accountsReducer(before, AccountsActions.loadAccount({ id: 'other' }));
  expect(other).toMatchObject({ account: null, accountLoading: true });
  expect(accountsReducer(other, AccountsActions.loadAccountFailed({ error }))).toMatchObject({
    account: null,
    accountLoading: false,
    accountError: error,
  });
});

test('a changed status replaces the open account, but not another one', () => {
  const account = { ...testAccount, status: 'deactivated' as const };
  const changed = AccountsActions.statusChanged({ result: { account, emailSent: null } });
  const open = accountsReducer(start, AccountsActions.accountLoaded({ account: testAccount }));
  const waiting = accountsReducer(open, AccountsActions.deactivate({ id: account.id }));
  expect(waiting.changingStatus).toBe(true);

  expect(accountsReducer(waiting, changed)).toMatchObject({ account, changingStatus: false });
  const other = { ...waiting, account: { ...testAccount, id: 'other' } };
  expect(accountsReducer(other, changed).account?.id).toBe('other');
  expect(accountsReducer(waiting, AccountsActions.changeStatusFailed({ error }))).toEqual(open);
});
