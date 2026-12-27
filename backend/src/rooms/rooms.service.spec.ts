import { beforeEach, expect, test, vi } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { RoomsService } from './rooms.service.js';

const findMany = vi.fn();
const findUnique = vi.fn();
const create = vi.fn();
const update = vi.fn();
const prisma = {
  $queryRaw: vi.fn(),
  $transaction: (work: (client: unknown) => unknown) => work(prisma),
  room: { findMany, findUnique, create, update },
};
const service = new RoomsService(prisma as unknown as PrismaService);

const room = (number: string, floor = 2, occupied = 2) => ({
  id: number,
  number,
  floor,
  capacity: 3,
  active: true,
  _count: { assignments: occupied },
});
const repeated = new Prisma.PrismaClientKnownRequestError('Unique', {
  code: 'P2002',
  clientVersion: '7',
});

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([room('204')]);
  update.mockResolvedValue(room('204'));
});

test('rooms are ordered by floor and then as people read numbers', async () => {
  findMany.mockResolvedValue([room('10'), room('9'), room('101', 3), room('10A'), room('1', -1)]);

  expect((await service.list()).map(({ number }) => number)).toEqual([
    '1',
    '9',
    '10',
    '10A',
    '101',
  ]);
});

test('occupants and history are separate', async () => {
  const from = new Date('2026-09-01T10:00:00Z');
  const to = new Date('2026-12-01T10:00:00Z');
  const student = { id: 'ana', firstName: 'Ana', lastName: 'Ilić' };
  findUnique.mockResolvedValue({
    ...room('204'),
    assignments: [
      { student, from, to: null },
      { student, from, to },
    ],
  });

  const occupant = { accountId: 'ana', firstName: 'Ana', lastName: 'Ilić' };
  expect(await service.get('204')).toMatchObject({
    occupied: 2,
    occupants: [{ ...occupant, from: from.toISOString() }],
    history: [{ ...occupant, from: from.toISOString(), to: to.toISOString() }],
  });
});

test.each([
  ['ROOM_OCCUPIED', { active: false }],
  ['CAPACITY_TOO_LOW', { capacity: 1 }],
])('two occupants: %s', async (code, change) => {
  await expect(service.update('204', change)).rejects.toThrow(code);
  expect(update).not.toHaveBeenCalled();

  // Exactly enough beds
  await service.update('204', { capacity: 2, active: true });
  expect(update).toHaveBeenCalledOnce();
});

test('a repeated number has its own code', async () => {
  create.mockRejectedValue(repeated);
  update.mockRejectedValue(repeated);

  await expect(service.create({ number: '204', floor: 2, capacity: 3 })).rejects.toThrow(
    'ROOM_NUMBER_IN_USE',
  );
  await expect(service.update('204', { number: '205' })).rejects.toThrow('ROOM_NUMBER_IN_USE');
});

test('a room that does not exist is not found', async () => {
  findUnique.mockResolvedValue(null);
  findMany.mockResolvedValue([]);

  await expect(service.get('x')).rejects.toThrow('NOT_FOUND');
  await expect(service.update('x', {})).rejects.toThrow('NOT_FOUND');
});
