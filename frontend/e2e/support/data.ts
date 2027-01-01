import { test } from '@playwright/test';
import type { Category, Role } from '@dormitory/shared';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Client, type QueryResultRow } from 'pg';

/** The password of all accounts created here and of the test accounts from the README. */
export const PASSWORD = 'dormitory';

export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface Report {
  id: string;
  title: string;
}

export interface Room {
  id: string;
  number: string;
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
  /** Where a student lives. */
  room?: Room;
  /** What a janitor takes. */
  specializations?: Category[];
  lastName?: string;
}): Promise<Account> {
  const { role, state = 'active', room, specializations = ['plumbing'] } = options;
  const account: Account = {
    id: randomUUID(),
    firstName: 'Test',
    lastName: options.lastName ?? 'Testić',
    email: `${test.info().project.name}-${randomBytes(4).toString('hex')}@dorm.test`,
  };
  await query(
    `INSERT INTO "User" (id, "firstName", "lastName", email, role, "passwordHash", "activatedAt",
                         "deactivatedAt", "updatedAt")
     SELECT $1, $2, $6, $3, $4::"Role",
            CASE WHEN $5 = 'not_activated' THEN NULL ELSE seeded."passwordHash" END,
            CASE WHEN $5 = 'not_activated' THEN NULL ELSE now() END,
            CASE WHEN $5 = 'deactivated' THEN now() END,
            now()
     FROM "User" seeded WHERE seeded.email = 'student@dorm.test'`,
    [account.id, account.firstName, account.email, role, state, account.lastName],
  );
  if (role === 'janitor') {
    await query(
      `INSERT INTO "JanitorSpecialization" ("janitorId", category)
       SELECT $1, unnest($2::"Category"[])`,
      [account.id, specializations],
    );
  }
  if (room) {
    await query(
      `INSERT INTO "RoomAssignment" (id, "studentId", "roomId", "from") VALUES ($1, $2, $3, now())`,
      [randomUUID(), account.id, room.id],
    );
  }
  return account;
}

/** A room that only this test uses. */
export async function createRoom(capacity: number): Promise<Room> {
  const letter = test.info().project.name.charAt(0).toUpperCase();
  const number = `${letter}${randomBytes(4).toString('hex').toUpperCase()}`;
  const room: Room = { id: randomUUID(), number };
  await query('INSERT INTO "Room" (id, number, floor, capacity) VALUES ($1, $2, 1, $3)', [
    room.id,
    room.number,
    capacity,
  ]);
  return room;
}

/** A report with a title that no other test has. It is waiting, unless a janitor has it. */
export async function createReport(
  reporter: Account,
  options: { category?: Category } & (
    | { janitor?: undefined }
    | {
        janitor: Account;
        status: 'accepted' | 'in_progress' | 'paused' | 'waiting_for_supplies';
      }
  ) = {},
): Promise<Report> {
  const { category = 'plumbing', janitor } = options;
  const report: Report = { id: randomUUID(), title: `Report ${randomBytes(4).toString('hex')}` };
  await query(
    `INSERT INTO "MaintenanceReport" (id, "reporterId", category, title, description, location,
                                      severity, status, "updatedAt")
     VALUES ($1, $2, $3::"Category", $4, 'It is broken.', 'Second floor', 'medium',
             $5::"MaintenanceReportStatus", now())`,
    [report.id, reporter.id, category, report.title, janitor ? options.status : 'waiting'],
  );
  await query(
    `INSERT INTO "MaintenanceReportEvent" (id, "maintenanceReportId", "actorId", "eventType", at)
     VALUES ($1, $2, $3, 'report_created', now())`,
    [randomUUID(), report.id, reporter.id],
  );
  if (janitor) {
    await query(
      `INSERT INTO "Job" (id, "maintenanceReportId", "janitorId", "createdAt", "startedAt")
       VALUES ($1, $2, $3, now(), CASE WHEN $4 <> 'accepted' THEN now() END)`,
      [randomUUID(), report.id, janitor.id, options.status],
    );
  }
  return report;
}

/** What a janitor asked for. The report has to be waiting for supplies. */
export async function createSupplyRequest(
  report: Report,
  janitor: Account,
  options: { item?: string; note?: string; expectedAt?: string } = {},
): Promise<void> {
  const { item = 'Washer', note = null, expectedAt = null } = options;
  const id = randomUUID();
  await query(
    `INSERT INTO "SupplyRequest" (id, "maintenanceReportId", "janitorId", note, status,
                                  "expectedAt", "createdAt", "updatedAt")
     VALUES ($1, $2, $3, $4, $5::"SupplyRequestStatus", $6::date, now(), now())`,
    [id, report.id, janitor.id, note, expectedAt ? 'ordered' : 'requested', expectedAt],
  );
  await query(
    `INSERT INTO "SupplyRequestItem" (id, "supplyRequestId", name, quantity) VALUES ($1, $2, $3, 2)`,
    [randomUUID(), id, item],
  );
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

/** From now on, only janitors created later take these repairs. */
export async function removeSpecialization(category: Category): Promise<void> {
  await query('DELETE FROM "JanitorSpecialization" WHERE category = $1::"Category"', [category]);
}
