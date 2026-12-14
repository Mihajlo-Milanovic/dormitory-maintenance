import { UserRole } from '@models/user/user-role.model';
import { JanitorSpecialization } from '@models/janitor-specialication.model';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  specializations?: JanitorSpecialization[];
  isActive: boolean;
  activatedAt?: string | null;
  createdAt: string;
}
