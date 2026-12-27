import { beforeEach, expect, test, vi } from 'vitest';
import type { EmailTokenService } from '../../auth/email-token.service.js';
import { Prisma, type User } from '../../generated/prisma/client.js';
import type { MailService } from '../../mail/mail.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { RoomAssignmentsService } from '../../rooms/room-assignments.service.js';
import { ImportService } from './import.service.js';

const findUsers = vi.fn();
const createUsers = vi.fn();
const assignMany = vi.fn();
const sendInBackground = vi.fn();
const tx = {
  $queryRaw: vi.fn(),
  room: {
    findMany: vi
      .fn()
      .mockResolvedValue([
        { id: 'r1', number: '204A', capacity: 3, active: true, _count: { assignments: 1 } },
      ]),
  },
  user: { findMany: findUsers, createManyAndReturn: createUsers },
};
const transaction = vi.fn((work: (client: unknown) => unknown) => work(tx));

const service = new ImportService(
  { $transaction: transaction } as unknown as PrismaService,
  {
    createForNew: (_: unknown, ids: string[]) =>
      Promise.resolve(ids.map((id) => ({ id: `link of ${id}`, url: 'https://dorm.example' }))),
  } as unknown as EmailTokenService,
  { assignMany } as unknown as RoomAssignmentsService,
  { sendInBackground } as unknown as MailService,
);
const caller = { id: 'manager' } as User;
const file = (...rows: string[]) =>
  Buffer.from(['firstName,lastName,email,roomNumber', ...rows].join('\n'));
const two = file('Iva,Ivić,iva@dorm.rs,204a', 'Ana,Anić,ANA@dorm.rs,204A');

const repeated = new Prisma.PrismaClientKnownRequestError('Unique', {
  code: 'P2002',
  clientVersion: '7',
});

beforeEach(() => {
  vi.clearAllMocks();
  findUsers.mockResolvedValue([]);
  createUsers.mockImplementation(({ data }: { data: unknown[] }) => Promise.resolve(data));
});

test('saves the accounts in order of email and only then sends the links', async () => {
  expect(await service.import(caller, two)).toEqual({ created: 2 });

  const { data } = createUsers.mock.calls[0]?.[0] as { data: { id: string; email: string }[] };
  expect(data.map(({ email }) => email)).toEqual(['ana@dorm.rs', 'iva@dorm.rs']);
  expect(data[0]).toMatchObject({ role: 'student', firstName: 'Ana' });
  expect(assignMany).toHaveBeenCalledExactlyOnceWith(
    tx,
    data.map(({ id }) => ({ studentId: id, roomId: 'r1' })),
  );
  expect(sendInBackground.mock.calls.map(([mail]) => mail as unknown)).toMatchObject([
    { to: 'ana@dorm.rs', linkId: `link of ${data[0]?.id}` },
    { to: 'iva@dorm.rs', linkId: `link of ${data[1]?.id}` },
  ]);
});

test('lists all errors by row and column and saves nothing', async () => {
  findUsers.mockResolvedValue([{ email: 'ana@dorm.rs' }]);
  const answer = service.import(
    caller,
    file(',Ivić,iva,205', 'Ana,Anić,ana@dorm.rs,204', 'Ana,,ANA@dorm.rs,204a'),
  );

  await expect(answer).rejects.toMatchObject({
    body: {
      code: 'IMPORT_INVALID',
      details: [
        { row: 2, column: 'firstName', code: 'REQUIRED' },
        { row: 2, column: 'email', code: 'EMAIL_INVALID' },
        { row: 2, column: 'roomNumber', code: 'ROOM_NOT_FOUND' },
        { row: 3, column: 'email', code: 'EMAIL_REPEATED' },
        { row: 3, column: 'email', code: 'EMAIL_IN_USE' },
        { row: 3, column: 'roomNumber', code: 'ROOM_NOT_FOUND' },
        { row: 4, column: 'lastName', code: 'REQUIRED' },
        { row: 4, column: 'email', code: 'EMAIL_REPEATED' },
        { row: 4, column: 'email', code: 'EMAIL_IN_USE' },
      ],
    },
  });
  expect(createUsers).not.toHaveBeenCalled();
  expect(sendInBackground).not.toHaveBeenCalled();
});

test('a row with another error also needs a bed', async () => {
  const rows = ['Ana,Anić,ana@dorm.rs,204A', 'Iva,Ivić,iva@dorm.rs,204A', 'Eva,Ević,eva,204A'];

  await expect(service.import(caller, file(...rows))).rejects.toMatchObject({
    body: {
      details: [
        { row: 2, code: 'ROOM_FULL' },
        { row: 3, code: 'ROOM_FULL' },
        { row: 4, code: 'EMAIL_INVALID' },
        { row: 4, code: 'ROOM_FULL' },
      ],
    },
  });
});

test('checks again if someone takes an email in the meantime, at most three times', async () => {
  createUsers.mockRejectedValueOnce(repeated);
  expect(await service.import(caller, two)).toEqual({ created: 2 });
  expect(transaction).toHaveBeenCalledTimes(2);
  expect(sendInBackground).toHaveBeenCalledTimes(2);

  transaction.mockClear();
  createUsers.mockRejectedValue(repeated);
  await expect(service.import(caller, two)).rejects.toThrow('INTERNAL_ERROR');
  expect(transaction).toHaveBeenCalledTimes(3);
});

test('other errors are not repeated', async () => {
  createUsers.mockRejectedValue(new Error('connection lost'));

  await expect(service.import(caller, two)).rejects.toThrow('connection lost');
  expect(transaction).toHaveBeenCalledOnce();
});
