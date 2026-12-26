import { test } from '@playwright/test';
import type { Role } from '@dormitory/shared';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';

/** The password of all accounts created here and of the test accounts from the README. */
export const PASSWORD = 'dormitory';

export interface Account {
  id: string;
  firstName: string;
  email: string;
}

/** Runs one query in the database of the browser tests. Any other database is refused. */
export async function query<Row extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<Row[]> {
  const url = process.env['DATABASE_URL_E2E'] ?? '';
  if (!URL.canParse(url) || !new URL(url).pathname.endsWith('_e2e')) {
    throw new Error('DATABASE_URL_E2E must name a database that ends in _e2e.');
  }

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query<Row>(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** An account that only this test uses. Its email contains the size of the screen. */
export async function createAccount(options: {
  role: Role;
  state?: 'active' | 'not_activated' | 'deactivated';
}): Promise<Account> {
  const { role, state = 'active' } = options;
  const account: Account = {
    id: randomUUID(),
    firstName: 'Test',
    email: `${test.info().project.name}-${randomBytes(4).toString('hex')}@dorm.test`,
  };
  await query(
    `INSERT INTO "User" (id, "firstName", "lastName", email, role, "passwordHash", "activatedAt",
                         "deactivatedAt", "updatedAt")
     SELECT $1, $2, 'Testić', $3, $4::"Role",
            CASE WHEN $5 = 'not_activated' THEN NULL ELSE seeded."passwordHash" END,
            CASE WHEN $5 = 'not_activated' THEN NULL ELSE now() END,
            CASE WHEN $5 = 'deactivated' THEN now() END,
            now()
     FROM "User" seeded WHERE seeded.email = 'student@dorm.test'`,
    [account.id, account.firstName, account.email, role, state],
  );
  if (role === 'janitor') {
    await query(
      `INSERT INTO "JanitorSpecialization" ("janitorId", category) VALUES ($1, 'plumbing')`,
      [account.id],
    );
  }
  return account;
}

/** An activation link that was sent five days ago. Returns the address of its page. */
export async function createExpiredActivationLink(account: Account): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO "EmailToken" (id, "userId", purpose, "tokenHash", "createdAt", "sentAt", "expiresAt")
     VALUES ($1, $2, 'activation', $3, now() - interval '5 days', now() - interval '5 days',
             now() - interval '2 days')`,
    [randomUUID(), account.id, createHash('sha256').update(token).digest('hex')],
  );
  return `/activate#token=${token}`;
}
