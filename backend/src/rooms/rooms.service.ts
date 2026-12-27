import type { CreateRoom, Room, RoomDetails, UpdateRoom } from '@dormitory/shared';
import { Injectable } from '@nestjs/common';
import { AppError } from '../common/app-error.js';
import { isUniqueViolation } from '../common/unique-violation.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockRooms, WITH_OCCUPIED, type RoomWithOccupied } from './room-lock.js';

/** Compares numbers inside a text as people do, so 9 comes before 10. */
const collator = new Intl.Collator('en', { numeric: true });

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<Room[]> {
    const rooms = await this.prisma.room.findMany({ include: WITH_OCCUPIED });
    return rooms
      .map(toRoom)
      .sort((a, b) => a.floor - b.floor || collator.compare(a.number, b.number));
  }

  async get(id: string): Promise<RoomDetails> {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        ...WITH_OCCUPIED,
        assignments: {
          include: { student: { select: { id: true, firstName: true, lastName: true } } },
          orderBy: [{ to: 'desc' }, { from: 'desc' }, { id: 'asc' }],
        },
      },
    });
    if (!room) {
      throw new AppError('NOT_FOUND');
    }

    const details: RoomDetails = { ...toRoom(room), occupants: [], history: [] };
    for (const { student, from, to } of room.assignments) {
      const occupant = {
        accountId: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        from: from.toISOString(),
      };
      if (to) {
        details.history.push({ ...occupant, to: to.toISOString() });
      } else {
        details.occupants.push(occupant);
      }
    }
    return details;
  }

  async create(data: CreateRoom): Promise<Room> {
    return refuseSameNumber(async () =>
      toRoom(await this.prisma.room.create({ data, include: WITH_OCCUPIED })),
    );
  }

  async update(id: string, data: UpdateRoom): Promise<Room> {
    return refuseSameNumber(() =>
      this.prisma.$transaction(async (tx) => {
        const [room] = await lockRooms(tx, [id]);
        if (!room) {
          throw new AppError('NOT_FOUND');
        }
        const occupied = room._count.assignments;
        if (data.active === false && occupied > 0) {
          throw new AppError('ROOM_OCCUPIED');
        }
        if (data.capacity !== undefined && data.capacity < occupied) {
          throw new AppError('CAPACITY_TOO_LOW');
        }
        return toRoom(await tx.room.update({ where: { id }, data, include: WITH_OCCUPIED }));
      }),
    );
  }
}

function toRoom(room: RoomWithOccupied): Room {
  const { id, number, floor, capacity, active } = room;
  return { id, number, floor, capacity, active, occupied: room._count.assignments };
}

/** The number is the only value of a room that cannot repeat. */
async function refuseSameNumber<Result>(save: () => Promise<Result>): Promise<Result> {
  try {
    return await save();
  } catch (error) {
    throw isUniqueViolation(error) ? new AppError('ROOM_NUMBER_IN_USE') : error;
  }
}
