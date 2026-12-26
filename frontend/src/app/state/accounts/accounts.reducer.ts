import type { Account, AccountList } from '@dormitory/shared';
import { createReducer, on } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';
import { AccountsActions } from './accounts.actions';

export interface AccountsState {
  list: AccountList | null;
  listLoading: boolean;
  listError: ErrorText | null;
  /** The account that is open in the details or in the form. */
  account: Account | null;
  accountLoading: boolean;
  accountError: ErrorText | null;
  /** The account is being deactivated or reactivated. */
  changingStatus: boolean;
}

export const initialAccountsState: AccountsState = {
  list: null,
  listLoading: false,
  listError: null,
  account: null,
  accountLoading: false,
  accountError: null,
  changingStatus: false,
};

export const accountsReducer = createReducer<AccountsState>(
  initialAccountsState,
  // The earlier list stays visible until the new one arrives.
  on(AccountsActions.loadList, (state) => ({ ...state, listLoading: true, listError: null })),
  on(AccountsActions.listLoaded, (state, { list }) => ({ ...state, list, listLoading: false })),
  on(AccountsActions.loadListFailed, (state, { error }) => ({
    ...state,
    list: null,
    listLoading: false,
    listError: error,
  })),

  on(AccountsActions.loadAccount, (state, { id }) => ({
    ...state,
    account: state.account?.id === id ? state.account : null,
    accountLoading: true,
    accountError: null,
  })),
  on(AccountsActions.accountLoaded, (state, { account }) => ({
    ...state,
    account,
    accountLoading: false,
  })),
  on(AccountsActions.loadAccountFailed, (state, { error }) => ({
    ...state,
    account: null,
    accountLoading: false,
    accountError: error,
  })),
  on(AccountsActions.saved, (state, { result }) => ({ ...state, account: result.account })),

  on(AccountsActions.deactivate, AccountsActions.reactivate, (state) => ({
    ...state,
    changingStatus: true,
  })),
  on(AccountsActions.statusChanged, (state, { result: { account } }) => ({
    ...state,
    // Another account may have been opened in the meantime.
    account: state.account?.id === account.id ? account : state.account,
    changingStatus: false,
  })),
  on(AccountsActions.changeStatusFailed, (state) => ({ ...state, changingStatus: false })),
);
