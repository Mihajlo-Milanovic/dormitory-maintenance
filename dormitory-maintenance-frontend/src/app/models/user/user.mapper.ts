import { ApiCreateUserPayload, ApiUpdateUserPayload, ApiUser } from '@models/user/api-user.model';
import { JanitorSpecialization } from '@models/janitor-specialication.model';
import { User } from '@models/user/user.model';

/** Backend users use `active` and a specialization list; the UI keeps the full list. */
export function mapApiUser(raw: ApiUser): User {
  const specializations: JanitorSpecialization[] = (raw.specializations ?? []).map(
    ({ category }) => category,
  );

  return {
    id: raw.id,
    email: raw.email,
    name: raw.name,
    role: raw.role,
    specializations,
    isActive: raw.active,
    activatedAt: raw.activatedAt ?? null,
    createdAt: raw.createdAt,
  };
}

function specializationList(payload: Partial<User>): JanitorSpecialization[] {
  return payload.specializations?.length ? payload.specializations : [];
}

/** `CreateUserDto` accepts `specializations: Category[]`, never the UI's singular field. */
export function toCreateUserPayload(payload: Partial<User>): ApiCreateUserPayload {
  const { specializations, isActive, activatedAt, id, createdAt, ...rest } = payload;
  const values = specializationList({ specializations });
  return values.length ? { ...rest, specializations: values } : rest;
}

/** `UpdateUserDto` accepts `active` / `specializations: Category[]`. */
export function toUpdateUserPayload(payload: Partial<User>): ApiUpdateUserPayload {
  const { specializations, isActive, activatedAt, id, createdAt, ...rest } = payload;
  const values = specializationList({ specializations });
  return {
    ...rest,
    ...(isActive === undefined ? {} : { active: isActive }),
    ...(values.length ? { specializations: values } : {}),
  };
}
