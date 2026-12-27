import type { Account, AccountList, ImportResult } from '@dormitory/shared';
import { createReducer, on } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';
import { AccountsActions, type ImportFailure } from './accounts.actions';

export interface AccountsState {
  list: AccountList | null;
  listLoading: boolean;
  listError: ErrorText | null;
  /** The account that is open in the details or in the form. */
  account: Account | null;
  accountLoading: boolean;
  accountError: ErrorText | null;
  /** The account is being deactivated, reactivated or moved. */
  changing: boolean;
  importing: boolean;
  importResult: ImportResult | null;
  importFailure: ImportFailure | null;
}

export const initialAccountsState: AccountsState = {
  list: null,
  listLoading: false,
  listError: null,
  account: null,
  accountLoading: false,
  accountError: null,
  changing: false,
  importing: false,
  importResult: null,
  importFailure: null,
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

  on(AccountsActions.deactivate, AccountsActions.reactivate, AccountsActions.move, (state) => ({
    ...state,
    changing: true,
  })),
  on(AccountsActions.changed, (state, { result: { account } }) => ({
    ...state,
    // Another account may have been opened in the meantime.
    account: state.account?.id === account.id ? account : state.account,
    changing: false,
  })),
  on(AccountsActions.changeFailed, (state) => ({ ...state, changing: false })),

  // An import may still be running if the page was closed and opened again.
  on(AccountsActions.openImport, (state) => ({
    ...state,
    importResult: null,
    importFailure: null,
  })),
  on(AccountsActions.import, (state) => ({ ...state, importing: true, importFailure: null })),
  on(AccountsActions.imported, (state, { result }) => ({
    ...state,
    importing: false,
    importResult: result,
  })),
  on(AccountsActions.importFailed, (state, { failure }) => ({
    ...state,
    importing: false,
    importFailure: failure,
  })),
);
