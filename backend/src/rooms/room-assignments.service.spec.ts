import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { RoomAssignmentsService } from './room-assignments.service.js';

const findRooms = vi.fn();
const findStudent = vi.fn();
const findCurrent = vi.fn();
const create = vi.fn();
const createMany = vi.fn();
const update = vi.fn();
const tx = {
  $queryRaw: vi.fn(),
  user: { findUniqueOrThrow: findStudent },
  room: { findMany: findRooms },
  roomAssignment: { findFirst: findCurrent, create, createMany, update },
} as unknown as Prisma.TransactionClient;

const now = new Date();
const service = new RoomAssignmentsService({ now: () => now });
const room = { id: 'new', capacity: 2, active: true, _count: { assignments: 1 } };

beforeEach(() => {
  vi.clearAllMocks();
  findRooms.mockResolvedValue([room]);
  findStudent.mockResolvedValue({ id: 'student', deactivatedAt: null });
  findCurrent.mockResolvedValue({ id: 'assignment', roomId: 'old' });
});

test('takes a free bed', async () => {
  await service.assign(tx, 'student', 'new');

  expect(create).toHaveBeenCalledExactlyOnceWith({
    data: { studentId: 'student', roomId: 'new', from: now },
  });
});

test.each([
  ['ROOM_NOT_FOUND', []],
  ['ROOM_INACTIVE', [{ ...room, active: false }]],
  ['ROOM_FULL', [{ ...room, _count: { assignments: 2 } }]],
])('refuses with %s', async (code, rooms) => {
  findRooms.mockResolvedValue(rooms);

  await expect(service.assign(tx, 'student', 'new')).rejects.toThrow(code);
  await expect(service.move(tx, 'student', 'new')).rejects.toThrow(code);
  expect(create).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

describe('moving', () => {
  test('ends the old assignment and starts the new one at the same time', async () => {
    await service.move(tx, 'student', 'new');

    expect(update).toHaveBeenCalledExactlyOnceWith({
      where: { id: 'assignment' },
      data: { to: now },
    });
    expect(create).toHaveBeenCalledExactlyOnceWith({
      data: { studentId: 'student', roomId: 'new', from: now },
    });
  });

  test('is refused for the same room and for a deactivated student', async () => {
    await expect(service.move(tx, 'student', 'old')).rejects.toThrow('ALREADY_IN_ROOM');

    findStudent.mockResolvedValue({ id: 'student', deactivatedAt: now });
    await expect(service.move(tx, 'student', 'new')).rejects.toThrow('STUDENT_DEACTIVATED');
    expect(update).not.toHaveBeenCalled();
  });
});

test('many students move in at the same time', async () => {
  await service.assignMany(tx, [
    { studentId: 'ana', roomId: 'new' },
    { studentId: 'iva', roomId: 'old' },
  ]);

  expect(createMany).toHaveBeenCalledExactlyOnceWith({
    data: [
      { studentId: 'ana', roomId: 'new', from: now },
      { studentId: 'iva', roomId: 'old', from: now },
    ],
  });
});

test('closing does nothing for someone without a room', async () => {
  await service.close(tx, 'student');
  expect(update).toHaveBeenCalledOnce();

  findCurrent.mockResolvedValue(null);
  await service.close(tx, 'porter');
  expect(update).toHaveBeenCalledOnce();
});
