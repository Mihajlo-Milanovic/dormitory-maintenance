import type { Prisma, Room, User } from '../../src/generated/prisma/client.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createUser } from './accounts.js';
import type { TestApp } from './app.js';

let last = 0;

/** A room with a number that no other test room has. */
export async function createRoom(
  app: TestApp,
  data: Partial<Prisma.RoomCreateInput> = {},
): Promise<Room> {
  last += 1;
  return app.nest
    .get(PrismaService)
    .room.create({ data: { number: `T${last}`, floor: 2, capacity: 2, ...data } });
}

/** An activated student who lives in a room. */
export async function createStudent(
  app: TestApp,
  roomId: string,
  data: Partial<Prisma.UserCreateInput> = {},
): Promise<User> {
  return createUser(app, {
    role: 'student',
    roomAssignments: { create: { roomId, from: new Date() } },
    ...data,
  });
}
