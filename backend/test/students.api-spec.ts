import type { Account, AccountResult, RoomDetails } from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import type { Room } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createUser, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createRoom, createStudent } from './support/rooms.js';

const app = useTestApp();
const UNKNOWN_ID = '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e';

let headers: { Cookie: string };
let room: Room;
beforeEach(async () => {
  ({ headers } = await createCaller(app(), 'dorm_manager'));
  room = await createRoom(app(), { capacity: 2 });
});

type Coded = { code?: string };

const add = async (roomId: string | undefined, email = 'new@dorm.test') => {
  const data = { role: 'student', firstName: 'Iva', lastName: 'Ivić', email, roomId };
  return readAnswer<AccountResult & Coded>(await app().post('/accounts', data, headers));
};

const move = async (id: string, roomId: string) =>
  readAnswer<Account & Coded>(await app().post(`/accounts/${id}/room`, { roomId }, headers));

const deactivate = async (id: string) =>
  readAnswer<Account & Coded>(await app().post(`/accounts/${id}/deactivate`, {}, headers));

const reactivate = async (id: string, roomId?: string) =>
  readAnswer<AccountResult & Coded>(
    await app().post(`/accounts/${id}/reactivate`, { roomId }, headers),
  );

const details = async ({ id }: Room) =>
  (await (await app().request(`/rooms/${id}`, { headers })).json()) as RoomDetails;

/** The numbers of the current assignments of a student. */
const current = (studentId: string) =>
  app()
    .nest.get(PrismaService)
    .roomAssignment.count({ where: { studentId, to: null } });

async function unavailableRooms() {
  const full = await createRoom(app(), { capacity: 1 });
  await createStudent(app(), full.id);
  const inactive = await createRoom(app(), { active: false });
  return [
    [full.id, { http: 409, code: 'ROOM_FULL' }],
    [inactive.id, { http: 409, code: 'ROOM_INACTIVE' }],
    [UNKNOWN_ID, { http: 404, code: 'ROOM_NOT_FOUND' }],
  ] as const;
}

describe('creating a student', () => {
  test('takes a bed and sends the link', async () => {
    expect(await add(room.id)).toMatchObject({
      http: 201,
      emailSent: true,
      account: { role: 'student', room: { id: room.id, number: room.number } },
    });
    expect((await details(room)).occupants).toMatchObject([{ firstName: 'Iva' }]);
    expect(app().mail.to('new@dorm.test')).toHaveLength(1);
  });

  test('without an available room saves and sends nothing', async () => {
    for (const [roomId, answer] of await unavailableRooms()) {
      expect(await add(roomId)).toEqual(answer);
    }
    const invalid = (code: string) => ({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [{ field: 'roomId', code }],
    });
    expect(await add(undefined)).toEqual(invalid('REQUIRED'));
    expect(await add('204')).toEqual(invalid('INVALID_VALUE'));

    expect(app().mail.to('new@dorm.test')).toEqual([]);
    expect(await add(room.id)).toMatchObject({ http: 201 }); // the email is still free
  });

  test('with an email that is already used takes no bed', async () => {
    await createUser(app(), { email: 'new@dorm.test' });

    expect(await add(room.id)).toEqual({ http: 409, code: 'EMAIL_IN_USE' });
    expect((await details(room)).occupied).toBe(0);
  });

  test('10 requests for the last bed at the same moment: one succeeds', async () => {
    await createStudent(app(), room.id);

    const answers = await Promise.all(
      Array.from({ length: 10 }, (_, index) => add(room.id, `student${index}@dorm.test`)),
    );

    expect(answers.filter(({ http }) => http === 201)).toHaveLength(1);
    expect(answers.filter(({ code }) => code === 'ROOM_FULL')).toHaveLength(9);
    expect((await details(room)).occupied).toBe(2);
  });
});

describe('moving a student', () => {
  test('keeps the history of both rooms', async () => {
    const other = await createRoom(app());
    const student = await createStudent(app(), room.id);

    expect(await move(student.id, other.id)).toMatchObject({
      http: 200,
      room: { number: other.number },
    });

    const [old, now] = [await details(room), await details(other)];
    expect(old).toMatchObject({ occupants: [], history: [{ accountId: student.id }] });
    expect(now).toMatchObject({ occupants: [{ accountId: student.id }], history: [] });
    expect(old.history[0]?.to).toBe(now.occupants[0]?.from);

    // And back again
    await move(student.id, room.id);
    expect(await details(room)).toMatchObject({ occupied: 1, history: [{}] });
  });

  test('is refused with the reason, and the student stays', async () => {
    const student = await createStudent(app(), room.id);

    expect(await move(student.id, room.id)).toEqual({ http: 409, code: 'ALREADY_IN_ROOM' });
    expect(await move(student.id, room.id.toUpperCase())).toMatchObject({
      code: 'ALREADY_IN_ROOM',
    });
    for (const [roomId, answer] of await unavailableRooms()) {
      expect(await move(student.id, roomId)).toEqual(answer);
    }
    expect(await details(room)).toMatchObject({ occupied: 1, history: [] });

    await deactivate(student.id);
    const other = await createRoom(app());
    expect(await move(student.id, other.id)).toEqual({ http: 409, code: 'STUDENT_DEACTIVATED' });
  });

  test('is only for the dorm manager, and only for students', async () => {
    const student = await createStudent(app(), room.id);
    const porter = await createUser(app(), { role: 'porter' });
    const other = await createRoom(app());
    const admin = await createCaller(app(), 'admin');

    const body = { roomId: other.id };
    const refused = await app().post(`/accounts/${student.id}/room`, body, admin.headers);
    expect(refused.status).toBe(403);
    expect(await move(porter.id, other.id)).toEqual({ http: 404, code: 'NOT_FOUND' });
  });

  test('two students change places at the same moment, without waiting for each other', async () => {
    const other = await createRoom(app(), { capacity: 2 });
    const first = await createStudent(app(), room.id);
    const second = await createStudent(app(), other.id);

    for (let round = 0; round < 5; round++) {
      const [there, back] = round % 2 === 0 ? [other, room] : [room, other];
      const answers = await Promise.all([move(first.id, there.id), move(second.id, back.id)]);
      expect(answers.map(({ http }) => http)).toEqual([200, 200]);
    }
  });
});

describe('at the same moment', () => {
  test('lowering the capacity while someone moves in', async () => {
    await createStudent(app(), room.id);

    const [lowered, added] = await Promise.all([
      app().patch(`/rooms/${room.id}`, { capacity: 1 }, headers),
      add(room.id),
    ]);

    expect([
      [200, 409],
      [409, 201],
    ]).toContainEqual([lowered.status, added.http]);
    const { capacity, occupied } = await details(room);
    expect(occupied).toBeLessThanOrEqual(capacity);
  });

  test('moving and deactivating the same student leaves no bed taken', async () => {
    const other = await createRoom(app());

    for (let round = 0; round < 5; round++) {
      const student = await createStudent(app(), room.id);
      const [moved, deactivated] = await Promise.all([
        move(student.id, other.id),
        deactivate(student.id),
      ]);

      expect([200, 409]).toContain(moved.http);
      expect(deactivated).toMatchObject({ http: 200, status: 'deactivated', room: null });
      expect(await current(student.id)).toBe(0);
    }
  });
});

describe('leaving and coming back', () => {
  test('deactivation frees the bed', async () => {
    const student = await createStudent(app(), room.id);

    expect(await deactivate(student.id)).toMatchObject({ status: 'deactivated', room: null });
    expect(await details(room)).toMatchObject({
      occupied: 0,
      occupants: [],
      history: [{ accountId: student.id }],
    });
  });

  test('reactivation needs a room with a free bed', async () => {
    const student = await createStudent(app(), room.id);
    await deactivate(student.id);

    expect(await reactivate(student.id)).toEqual({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [{ field: 'roomId', code: 'REQUIRED' }],
    });
    for (const [roomId, answer] of await unavailableRooms()) {
      expect(await reactivate(student.id, roomId)).toEqual(answer);
    }
    expect(await current(student.id)).toBe(0);

    expect(await reactivate(student.id, room.id)).toMatchObject({
      http: 200,
      emailSent: null,
      account: { status: 'active', room: { id: room.id } },
    });
  });

  test('reactivating an active student changes nothing', async () => {
    const student = await createStudent(app(), room.id);
    const other = await createRoom(app());

    expect(await reactivate(student.id, other.id)).toMatchObject({
      http: 200,
      account: { room: { id: room.id } },
    });
  });
});
