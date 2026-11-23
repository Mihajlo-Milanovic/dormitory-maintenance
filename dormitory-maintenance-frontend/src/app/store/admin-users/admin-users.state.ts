import { User } from '@models/user.model';

export interface AdminUsersState {
  users: User[];
  loading: boolean;
  error: string | null;
  saving: boolean;
  mutationError: string | null;
}

export const initialAdminUsersState: AdminUsersState = {
  users: [],
  loading: false,
  error: null,
  saving: false,
  mutationError: null,
};
