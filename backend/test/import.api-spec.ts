import {
  IMPORT_MAX_BYTES,
  IMPORT_MAX_ROWS,
  ROLES,
  type AccountList,
  type ImportError,
  type ImportResult,
} from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import { MailService } from '../src/mail/mail.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createUser, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createRoom, createStudent } from './support/rooms.js';

const app = useTestApp();
const HEADER = 'firstName,lastName,email,roomNumber';

let headers: { Cookie: string };
beforeEach(async () => {
  ({ headers } = await createCaller(app(), 'dorm_manager'));
});

type Answer = Partial<ImportResult> & { http: number; code?: string; details?: ImportError[] };

async function send(body: FormData, as = headers): Promise<Answer> {
  const { APP_URL } = app().config;
  return readAnswer<Answer>(
    await app().request('/accounts/import', {
      method: 'POST',
      headers: { Origin: APP_URL, ...as },
      body,
    }),
  );
}

function upload(file: string | Uint8Array<ArrayBuffer>, as = headers): Promise<Answer> {
  const body = new FormData();
  body.append('file', new Blob([file]), 'students.csv');
  return send(body, as);
}

const importRows = (...rows: string[]) => upload([HEADER, ...rows].join('\n'));

const invalid = (...details: ImportError[]) => ({ http: 400, code: 'IMPORT_INVALID', details });
const wholeFile = (code: ImportError['code']) => invalid({ row: null, column: null, code });

const prisma = () => app().nest.get(PrismaService);
const imported = () => prisma().user.count({ where: { email: { endsWith: '@import.test' } } });

test.each(ROLES.filter((role) => role !== 'dorm_manager'))('%s has no access', async (role) => {
  const other = await createCaller(app(), role);

  expect(await upload(HEADER, other.headers)).toEqual({ http: 403, code: 'FORBIDDEN' });
});

test('creates the students with their rooms and sends the links afterwards', async () => {
  const room = await createRoom(app(), { number: '204A', capacity: 3 });
  await createStudent(app(), room.id);

  const answer = await upload(
    '\uFEFFroomNumber;email;note;lastName;firstName\r\n' +
      '204a;ANA@import.test;x;Ilić;Ana\r\n\r\n 204A ;iva@import.test;;Ivić;Iva;extra\r\n',
  );
  expect(answer).toEqual({ http: 201, created: 2 });
  await app().nest.get(MailService).finishBackground();

  const students = await prisma().user.findMany({
    where: { email: { endsWith: '@import.test' } },
    include: { emailTokens: true, roomAssignments: true },
    orderBy: { email: 'asc' },
  });
  expect(students).toMatchObject([
    { firstName: 'Ana', lastName: 'Ilić', email: 'ana@import.test', role: 'student' },
    { firstName: 'Iva', lastName: 'Ivić', email: 'iva@import.test', role: 'student' },
  ]);
  for (const { email, emailTokens, roomAssignments } of students) {
    expect(roomAssignments).toMatchObject([{ roomId: room.id, to: null }]);
    expect(emailTokens).toMatchObject([{ purpose: 'activation', usedAt: null }]);
    expect(emailTokens[0]?.sentAt).toBeInstanceOf(Date);
    expect(app().mail.to(email)).toHaveLength(1);
  }

  // The link belongs to the right person.
  const activation = await app().post('/auth/activate', {
    token: app().mail.newestToken('iva@import.test'),
    password: 'new password',
    preferredLocale: 'sr',
  });
  expect(activation.ok).toBe(true);
  const iva = await prisma().user.findUniqueOrThrow({ where: { email: 'iva@import.test' } });
  expect(iva.activatedAt).toBeInstanceOf(Date);
});

test('students whose email was not sent can be found in the list', async () => {
  const room = await createRoom(app());
  app().mail.failing = true;

  expect(await importRows(`Ana,Ilić,ana@import.test,${room.number}`)).toMatchObject({ created: 1 });
  await app().nest.get(MailService).finishBackground();

  const list = await app().request('/accounts?emailNotSent=true', { headers });
  expect(((await list.json()) as AccountList).items).toMatchObject([{ email: 'ana@import.test' }]);
});

test('all errors are listed by row, and nothing is saved or sent', async () => {
  const free = await createRoom(app(), { capacity: 5 });
  const small = await createRoom(app(), { capacity: 2 });
  await createStudent(app(), small.id);
  const inactive = await createRoom(app(), { active: false });
  await createUser(app(), { email: 'used@dorm.test' });

  const answer = await importRows(
    `Ana,Ilić,ok@import.test,${free.number}`,
    `,${'x'.repeat(101)},not an email,${free.number}`,
    'Ana', // the other cells are missing
    '',
    `Ana,Ilić,same@import.test,${free.number}`,
    `Iva,Ivić,SAME@import.test,${free.number}`,
    `Ana,Ilić,Used@dorm.test,NONE`,
    `Ana,Ilić,a@import.test,${inactive.number}`,
    // One free bed and two rows, one of them with another error
    `Ana,Ilić,b@import.test,${small.number}`,
    `Ana,Ilić,wrong,${small.number.toLowerCase()}`,
  );

  expect(answer).toEqual(
    invalid(
      { row: 3, column: 'firstName', code: 'REQUIRED' },
      { row: 3, column: 'lastName', code: 'TOO_LONG' },
      { row: 3, column: 'email', code: 'EMAIL_INVALID' },
      { row: 4, column: 'lastName', code: 'REQUIRED' },
      { row: 4, column: 'email', code: 'REQUIRED' },
      { row: 4, column: 'roomNumber', code: 'REQUIRED' },
      { row: 6, column: 'email', code: 'EMAIL_REPEATED' },
      { row: 7, column: 'email', code: 'EMAIL_REPEATED' },
      { row: 8, column: 'email', code: 'EMAIL_IN_USE' },
      { row: 8, column: 'roomNumber', code: 'ROOM_NOT_FOUND' },
      { row: 9, column: 'roomNumber', code: 'ROOM_INACTIVE' },
      { row: 10, column: 'roomNumber', code: 'ROOM_FULL' },
      { row: 11, column: 'email', code: 'EMAIL_INVALID' },
      { row: 11, column: 'roomNumber', code: 'ROOM_FULL' },
    ),
  );
  expect(await imported()).toBe(0);
  expect(app().mail.to('ok@import.test')).toEqual([]);
});

describe('a file that cannot be used', () => {
  test('is refused with one reason', async () => {
    expect(await upload('')).toEqual(wholeFile('FILE_EMPTY'));
    expect(await upload(`${HEADER}\n`)).toEqual(wholeFile('FILE_EMPTY'));
    expect(await upload(`${HEADER}\n"Ana`)).toEqual(wholeFile('FILE_MALFORMED'));
    expect(await upload(new Uint8Array([0xff, 0xfe, 0x41]))).toEqual(wholeFile('NOT_UTF8'));
    expect(await upload(HEADER + '\nAna'.repeat(IMPORT_MAX_ROWS + 1))).toEqual(
      wholeFile('TOO_MANY_ROWS'),
    );
    expect(await upload('firstName,lastName,email\nAna')).toEqual(
      invalid({ row: null, column: 'roomNumber', code: 'COLUMN_MISSING' }),
    );
  });

  test('also when the upload itself stops it', async () => {
    const row = `${HEADER}\nAna`;

    // Exactly the limit is still read.
    expect((await upload(row.padEnd(IMPORT_MAX_BYTES))).details).toHaveLength(3);
    expect(await upload(row.padEnd(IMPORT_MAX_BYTES + 1))).toEqual(wholeFile('FILE_TOO_LARGE'));
    expect(await upload('x'.repeat(5 * IMPORT_MAX_BYTES))).toEqual(wholeFile('FILE_TOO_LARGE'));
  });

  test('also without a file', async () => {
    const missing = {
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [{ field: 'file', code: 'REQUIRED' }],
    };
    expect(await send(new FormData())).toEqual(missing);
    expect(await readAnswer(await app().post('/accounts/import', {}, headers))).toEqual(missing);

    const other = new FormData();
    other.append('other', new Blob([HEADER]), 'students.csv');
    expect(await send(other)).toMatchObject({ http: 400, code: 'VALIDATION_FAILED' });
  });
});

test('the largest file is saved, and all its emails are sent', async () => {
  const beds = 20;
  const rooms = await Promise.all(
    Array.from({ length: IMPORT_MAX_ROWS / beds }, () => createRoom(app(), { capacity: beds })),
  );
  const rows = Array.from({ length: IMPORT_MAX_ROWS }, (_, index) => {
    const room = rooms[index % rooms.length]?.number ?? '';
    return `Ana,Ilić,student${index}@import.test,${room}`;
  });

  expect(await importRows(...rows)).toEqual({ http: 201, created: IMPORT_MAX_ROWS });
  await app().nest.get(MailService).finishBackground();

  expect(await prisma().emailToken.count({ where: { sentAt: { not: null } } })).toBe(
    IMPORT_MAX_ROWS,
  );
  expect(await prisma().roomAssignment.count({ where: { to: null } })).toBe(IMPORT_MAX_ROWS);
});

describe('at the same moment', () => {
  test('an email that is taken during the import is reported with its row', async () => {
    const room = await createRoom(app());

    // The account is saved, but others cannot see it until the end of this transaction.
    const answer = await prisma().$transaction(async (tx) => {
      await tx.user.create({
        data: { firstName: 'Eva', lastName: 'Ević', email: 'taken@import.test', role: 'porter' },
      });
      const waiting = importRows(
        `Ana,Ilić,ana@import.test,${room.number}`,
        `Eva,Ević,taken@import.test,${room.number}`,
      );
      // The checks have passed, and saving waits for this transaction.
      await expect
        .poll(
          () =>
            prisma().$queryRaw`SELECT 1 FROM pg_stat_activity
              WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        )
        .toHaveLength(1);
      return { waiting };
    });

    expect(await answer.waiting).toEqual(
      invalid({ row: 3, column: 'email', code: 'EMAIL_IN_USE' }),
    );
    expect(await imported()).toBe(1);
  });

  test('of two imports of the same file, one succeeds', async () => {
    const room = await createRoom(app(), { capacity: 10 });
    const rows = [1, 2, 3].map((index) => `Ana,Ilić,s${index}@import.test,${room.number}`);

    const answers = await Promise.all([importRows(...rows), importRows(...rows.toReversed())]);

    expect(answers.map(({ http }) => http).sort()).toEqual([201, 400]);
    expect(answers).toContainEqual(
      invalid(...[2, 3, 4].map((row) => ({ row, column: 'email', code: 'EMAIL_IN_USE' }) as const)),
    );
    expect(await imported()).toBe(3);
  });

  test('an import and a single student cannot take the same bed', async () => {
    const room = await createRoom(app(), { capacity: 2 });

    const [first, second] = await Promise.all([
      importRows(
        `Ana,Ilić,ana@import.test,${room.number}`,
        `Iva,Ivić,iva@import.test,${room.number}`,
      ),
      app().post(
        '/accounts',
        {
          role: 'student',
          firstName: 'Eva',
          lastName: 'Ević',
          email: 'eva@import.test',
          roomId: room.id,
        },
        headers,
      ),
    ]);

    expect([
      [201, 409],
      [400, 201],
    ]).toContainEqual([first.http, second.status]);
    expect(await imported()).toBe(first.http === 201 ? 2 : 1);
  });
});
