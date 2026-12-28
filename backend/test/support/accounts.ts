import type { Category, Role } from '@dormitory/shared';
import { randomUUID } from 'node:crypto';
import { AccountCreator } from '../../src/accounts/account-creator.js';
import { PasswordService } from '../../src/auth/password.service.js';
import type { Prisma, User } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import type { TestApp } from './app.js';

export const PASSWORD = 'correct password';

// Hashing is slow on purpose, so all test accounts share one hash.
let passwordHash: Promise<string> | undefined;

/** An activated account, unless the data says otherwise. */
export async function createUser(
  app: TestApp,
  data: Partial<Prisma.UserCreateInput> = {},
): Promise<User> {
  passwordHash ??= new PasswordService().hash(PASSWORD);
  return app.nest.get(PrismaService).user.create({
    data: {
      firstName: 'Ana',
      lastName: 'Ilić',
      email: `${randomUUID()}@dorm.test`,
      role: 'student',
      passwordHash: await passwordHash,
      activatedAt: new Date(),
      ...data,
    },
  });
}

/** An account that is not activated, and the token of its link. */
export async function createNewUser(
  app: TestApp,
  email = 'new@dorm.test',
): Promise<{ user: User; token: string }> {
  const creator = app.nest.get(AccountCreator);
  const { user, link } = await app.nest
    .get(PrismaService)
    .$transaction((tx) =>
      creator.create(tx, { firstName: 'Novak', lastName: 'Nović', email, role: 'porter' }),
    );
  return { user, token: link.url.split('#token=')[1] ?? '' };
}

/** Creates an activated account with a role and logs in. */
export async function createCaller(
  app: TestApp,
  role: Role,
): Promise<{ user: User; headers: { Cookie: string } }> {
  const user = await createUser(app, { role });
  return { user, headers: { Cookie: await logIn(app, user.email) } };
}

/** An activated janitor who takes these kinds of repairs. */
export async function createJanitor(
  app: TestApp,
  specializations: Category[],
  data: Partial<Prisma.UserCreateInput> = {},
): Promise<{ user: User; headers: { Cookie: string } }> {
  const user = await createUser(app, {
    role: 'janitor',
    specializations: { create: specializations.map((category) => ({ category })) },
    ...data,
  });
  return { user, headers: { Cookie: await logIn(app, user.email) } };
}

/** Reads an answer together with its HTTP status. */
export async function readAnswer<Body = Record<string, unknown>>(
  response: Response,
): Promise<Body & { http: number }> {
  const text = await response.text();
  return { ...(text ? (JSON.parse(text) as Body) : ({} as Body)), http: response.status };
}

/** Logs in and returns the cookie for the next requests. */
export async function logIn(app: TestApp, email: string, password = PASSWORD): Promise<string> {
  const response = await app.post('/auth/login', { email, password });
  if (response.status !== 200) {
    throw new Error(`Login answered ${response.status}: ${await response.text()}`);
  }
  return response.headers.getSetCookie()[0]?.split(';')[0] ?? '';
}
