import type {
  Account,
  AccountList,
  AccountQuery,
  AccountResult,
  CreateAccount,
  ImportError,
  ImportResult,
  UpdateAccount,
} from '@dormitory/shared';
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { ErrorText, ServerError } from '../../core/api-error';

export interface ImportFailure {
  text: ErrorText;
  /** What is wrong in the file. Empty for any other error. */
  errors: ImportError[];
}

export const AccountsActions = createActionGroup({
  source: 'Accounts',
  events: {
    'Load List': props<{ query: AccountQuery }>(),
    'List Loaded': props<{ list: AccountList }>(),
    'Load List Failed': props<{ error: ErrorText }>(),

    'Load Account': props<{ id: string }>(),
    'Account Loaded': props<{ account: Account }>(),
    'Load Account Failed': props<{ error: ErrorText }>(),

    /** Sent by the form. `Saved` opens the details, and the form shows the errors. */
    Create: props<{ data: CreateAccount }>(),
    Update: props<{ id: string; data: UpdateAccount }>(),
    Saved: props<{ result: AccountResult }>(),
    'Save Failed': props<{ error: ServerError }>(),

    Deactivate: props<{ id: string }>(),
    /** A student also needs a room. */
    Reactivate: props<{ id: string; roomId?: string }>(),
    /** Moves a student to another room. */
    Move: props<{ id: string; roomId: string }>(),
    Changed: props<{ result: AccountResult }>(),
    'Change Failed': props<{ error: ErrorText }>(),

    /** Clears what an earlier import has left. */
    'Open Import': emptyProps(),
    Import: props<{ file: File }>(),
    Imported: props<{ result: ImportResult }>(),
    'Import Failed': props<{ failure: ImportFailure }>(),
  },
});
