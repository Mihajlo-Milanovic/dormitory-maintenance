import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { User } from '@models/user/user.model';
import { CsvImportResult } from '@models/csv-import-result.model';

export const AdminUsersActions = createActionGroup({
  source: 'Admin Users',
  events: {
    'Load Users': emptyProps(),
    'Load Users Success': props<{ users: User[] }>(),
    'Load Users Failure': props<{ error: string }>(),

    'Create User': props<{ payload: Partial<User> }>(),
    'Create User Success': props<{ user: User; emailSent?: boolean }>(),
    'Create User Failure': props<{ error: string }>(),

    'Import Users Csv': props<{ csv: string }>(),
    'Import Users Csv Success': props<{ result: CsvImportResult }>(),
    'Import Users Csv Failure': props<{ error: string }>(),

    'Update User': props<{ id: string; payload: Partial<User> }>(),
    'Update User Success': props<{ user: User }>(),
    'Update User Failure': props<{ error: string }>(),

    'Resend Activation Email': props<{ id: string }>(),
    'Resend Activation Email Success': props<{ message: string; emailSent: boolean }>(),
    'Resend Activation Email Failure': props<{ error: string }>(),
  },
});
