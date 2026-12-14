import { JanitorSpecialization } from '@models/janitor-specialication.model';
import { UserRole } from '@models/user/user-role.model';

/** Raw user shape returned by the backend (`active` / `specializations[]`). */
export interface ApiUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  roomNumber?: string | null;
  active: boolean;
  activatedAt?: string | null;
  specializations?: Array<{ category: JanitorSpecialization }> | null;
  createdAt: string;
}

/** Request bodies accepted by `CreateUserDto` / `UpdateUserDto`. */
export interface ApiCreateUserPayload {
  name?: string;
  email?: string;
  role?: UserRole;
  roomNumber?: string;
  specializations?: JanitorSpecialization[];
}

export interface ApiUpdateUserPayload {
  role?: UserRole;
  active?: boolean;
  roomNumber?: string;
  specializations?: JanitorSpecialization[];
}
