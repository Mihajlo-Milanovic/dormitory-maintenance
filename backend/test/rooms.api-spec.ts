import { ROLES, type Room, type RoomDetails } from '@dormitory/shared';
import { beforeEach, describe, expect, test } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { createRoom, createStudent } from './support/rooms.js';

const app = useTestApp();

let headers: { Cookie: string };
beforeEach(async () => {
  ({ headers } = await createCaller(app(), 'dorm_manager'));
});

const list = async () => (await (await app().request('/rooms', { headers })).json()) as Room[];

const get = async (id: string) =>
  readAnswer<RoomDetails>(await app().request(`/rooms/${id}`, { headers }));

const add = async (data: object = {}) =>
  readAnswer<Room & { code?: string }>(
    await app().post('/rooms', { number: '204', floor: 2, capacity: 3, ...data }, headers),
  );

const change = async (id: string, data: object) =>
  readAnswer<Room & { code?: string }>(await app().patch(`/rooms/${id}`, data, headers));

test.each(ROLES.filter((role) => role !== 'dorm_manager'))('%s has no access', async (role) => {
  const room = await createRoom(app());
  const other = await createCaller(app(), role);

  const answers = [
    await app().request('/rooms', other),
    await app().request(`/rooms/${room.id}`, other),
    await app().post('/rooms', { number: '1', floor: 1, capacity: 1 }, other.headers),
    await app().patch(`/rooms/${room.id}`, { capacity: 5 }, other.headers),
  ];

  expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403]);
  expect(await list()).toEqual([{ ...room, occupied: 0 }]);
});

describe('reading', () => {
  test('occupied beds are counted, without former occupants', async () => {
    const [first, second] = [await createRoom(app()), await createRoom(app())];
    const ana = await createStudent(app(), first.id, { lastName: 'Babić' });
    const iva = await createStudent(app(), first.id, { lastName: 'Zorić' });
    await app().post(`/accounts/${ana.id}/room`, { roomId: second.id }, headers);

    expect((await list()).map(({ occupied }) => occupied)).toEqual([1, 1]);
    const room = await get(first.id);
    expect(room).toMatchObject({ http: 200, number: first.number, occupied: 1 });
    expect(room.occupants.map(({ accountId }) => accountId)).toEqual([iva.id]);
    expect(room.history).toMatchObject([{ accountId: ana.id, lastName: 'Babić' }]);
    expect(room.history[0]?.to).toEqual(expect.any(String));
  });

  test('9 comes before 10', async () => {
    for (const number of ['10', '9', '100']) {
      await createRoom(app(), { number, floor: 1 });
    }
    await createRoom(app(), { number: '200', floor: 0 });

    expect((await list()).map(({ number }) => number)).toEqual(['200', '9', '10', '100']);
  });

  test('a room that does not exist is not found', async () => {
    for (const id of ['204', '0b8f6a52-6a3c-4e0c-9a5e-3f0f5b1c2d3e']) {
      expect(await get(id)).toEqual({ http: 404, code: 'NOT_FOUND' });
      expect(await change(id, { capacity: 2 })).toEqual({ http: 404, code: 'NOT_FOUND' });
    }
  });
});

describe('creating and changing', () => {
  test('a new room is active and empty', async () => {
    expect(await add({ number: ' 204a ', active: false })).toEqual({
      http: 201,
      id: expect.any(String) as string,
      number: '204A',
      floor: 2,
      capacity: 3,
      active: true,
      occupied: 0,
    });
  });

  test('a number cannot repeat, also in lower case', async () => {
    await add({ number: '204A' });
    const { id } = await add({ number: '205' });
    const refused = { http: 409, code: 'ROOM_NUMBER_IN_USE' };

    expect(await add({ number: '204a' })).toEqual(refused);
    expect(await change(id, { number: '204a' })).toEqual(refused);
    // The form also sends the number that was not changed.
    expect(await change(id, { number: '205', floor: 3 })).toMatchObject({ http: 200, floor: 3 });
  });

  test('values that are not valid are refused', async () => {
    expect(await add({ number: '', floor: 99, capacity: 0 })).toEqual({
      http: 400,
      code: 'VALIDATION_FAILED',
      details: [
        { field: 'number', code: 'REQUIRED' },
        { field: 'floor', code: 'OUT_OF_RANGE' },
        { field: 'capacity', code: 'OUT_OF_RANGE' },
      ],
    });
  });

  test('the capacity cannot be lower than the number of occupants', async () => {
    const room = await createRoom(app(), { capacity: 3 });
    await createStudent(app(), room.id);
    await createStudent(app(), room.id);

    expect(await change(room.id, { capacity: 1 })).toEqual({
      http: 409,
      code: 'CAPACITY_TOO_LOW',
    });
    expect(await change(room.id, { capacity: 2 })).toMatchObject({ capacity: 2, occupied: 2 });
  });

  test('only an empty room can be made inactive', async () => {
    const room = await createRoom(app());
    const student = await createStudent(app(), room.id);
    expect(await change(room.id, { active: false })).toEqual({ http: 409, code: 'ROOM_OCCUPIED' });

    await app().post(`/accounts/${student.id}/deactivate`, {}, headers);
    expect(await change(room.id, { active: false })).toMatchObject({ http: 200, active: false });
    expect(await change(room.id, { active: true })).toMatchObject({ http: 200, active: true });
  });
});

test('the database itself refuses a second current room and a room without beds', async () => {
  const prisma = app().nest.get(PrismaService);
  const [first, second] = [await createRoom(app()), await createRoom(app())];
  const student = await createStudent(app(), first.id);
  const from = new Date();

  // This fails if a migration has removed the index that Prisma does not know about.
  await expect(
    prisma.roomAssignment.create({ data: { studentId: student.id, roomId: second.id, from } }),
  ).rejects.toMatchObject({ code: 'P2002' });
  await expect(createRoom(app(), { capacity: 0 })).rejects.toThrow('Room_capacity_check');

  // Ended assignments can repeat.
  const ended = { studentId: student.id, roomId: second.id, from, to: from };
  await prisma.roomAssignment.createMany({ data: [ended, ended] });
});
