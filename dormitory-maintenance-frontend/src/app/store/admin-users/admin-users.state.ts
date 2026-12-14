import { User } from '@models/user/user.model';
import { CsvImportResult } from '@models/csv-import-result.model';

export interface AdminUsersState {
  users: User[];
  loading: boolean;
  error: string | null;
  saving: boolean;
  mutationError: string | null;
  importResult: CsvImportResult | null;
}

export const initialAdminUsersState: AdminUsersState = {
  users: [],
  loading: false,
  error: null,
  saving: false,
  mutationError: null,
  importResult: null,
};
