import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { Clock } from '../common/clock.js';
import { lockUser } from '../common/user-lock.js';
import type { Prisma } from '../generated/prisma/client.js';
import { lockRooms, type RoomWithOccupied } from './room-lock.js';

/**
 * Who lives where. An existing student is always locked before the rooms, so a student who is
 * moved and deactivated at the same moment cannot keep a bed.
 */
@Injectable()
export class RoomAssignmentsService {
  constructor(private readonly clock: Clock) {}

  /** Locks a room and makes sure that someone can move in. */
  async lockFree(tx: Prisma.TransactionClient, roomId: string): Promise<void> {
    refuseUnavailable(await lockRooms(tx, [roomId]), roomId);
  }

  /** For a student who does not live anywhere. The student must be locked or just created. */
  async assign(tx: Prisma.TransactionClient, studentId: string, roomId: string): Promise<void> {
    await this.lockFree(tx, roomId);
    await tx.roomAssignment.create({ data: { studentId, roomId, from: this.clock.now() } });
  }

  /** The same for many students at once. The caller has locked the rooms and counted the beds. */
  async assignMany(
    tx: Prisma.TransactionClient,
    assignments: { studentId: string; roomId: string }[],
  ): Promise<void> {
    const from = this.clock.now();
    await tx.roomAssignment.createMany({
      data: assignments.map(({ studentId, roomId }) => ({ studentId, roomId, from })),
    });
  }

  async move(tx: Prisma.TransactionClient, studentId: string, roomId: string): Promise<void> {
    const student = await lockUser(tx, studentId);
    if (student.deactivatedAt) {
      throw new AppError('STUDENT_DEACTIVATED');
    }
    const current = await findCurrent(tx, studentId);
    if (current?.roomId === roomId) {
      throw new AppError('ALREADY_IN_ROOM');
    }

    refuseUnavailable(await lockRooms(tx, current ? [current.roomId, roomId] : [roomId]), roomId);
    const now = this.clock.now();
    if (current) {
      await tx.roomAssignment.update({ where: { id: current.id }, data: { to: now } });
    }
    await tx.roomAssignment.create({ data: { studentId, roomId, from: now } });
  }

  /** Frees the bed of a student. Does nothing for anyone who does not live in a room. */
  async close(tx: Prisma.TransactionClient, studentId: string): Promise<void> {
    const current = await findCurrent(tx, studentId);
    if (current) {
      await lockRooms(tx, [current.roomId]);
      await tx.roomAssignment.update({
        where: { id: current.id },
        data: { to: this.clock.now() },
      });
    }
  }
}

function findCurrent(tx: Prisma.TransactionClient, studentId: string) {
  return tx.roomAssignment.findFirst({ where: { studentId, to: null } });
}

function refuseUnavailable(rooms: RoomWithOccupied[], roomId: string): void {
  const room = rooms.find(({ id }) => id === roomId);
  if (!room) {
    throw new AppError('ROOM_NOT_FOUND');
  }
  if (!room.active) {
    throw new AppError('ROOM_INACTIVE');
  }
  if (room._count.assignments >= room.capacity) {
    throw new AppError('ROOM_FULL');
  }
}
