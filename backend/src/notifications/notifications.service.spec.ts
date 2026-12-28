import { Logger } from '@nestjs/common';
import { beforeEach, expect, test, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { LiveGateway } from './live.gateway.js';
import { NotificationsService, type NewNotification } from './notifications.service.js';

const now = new Date('2026-12-28T10:00:00Z');
const table = {
  createManyAndReturn: vi.fn(({ data }: { data: object[] }) =>
    Promise.resolve(data.map((row, index) => ({ id: String(index), readAt: null, ...row }))),
  ),
  groupBy: vi.fn(),
  findFirst: vi.fn(),
  updateMany: vi.fn(),
};
const prisma = { notification: table } as unknown as PrismaService;
const isOnline = vi.fn();
const send = vi.fn();
const service = new NotificationsService(prisma, { now: () => now }, {
  isOnline,
  send,
} as unknown as LiveGateway);

const assigned: NewNotification = {
  type: 'job_assigned',
  payload: { reportId: 'tap', title: 'Tap' },
  recipients: ['ana', 'dragan'],
};
const sent = {
  type: 'job_assigned',
  payload: { reportId: 'tap', title: 'Tap' },
  readAt: null,
  createdAt: '2026-12-28T10:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  isOnline.mockReturnValue(true);
  table.groupBy.mockResolvedValue([{ userId: 'dragan', _count: 4 }]);
});

test('every recipient gets their own notification', async () => {
  expect(await service.save(prisma, [assigned])).toEqual([
    { userId: 'ana', notification: { id: '0', ...sent } },
    { userId: 'dragan', notification: { id: '1', ...sent } },
  ]);
});

test('nothing is saved without recipients', async () => {
  expect(await service.save(prisma, [{ ...assigned, recipients: [] }])).toEqual([]);
  expect(table.createManyAndReturn).not.toHaveBeenCalled();
});

test('only those who are online get it live, with the number of unread ones', async () => {
  isOnline.mockImplementation((userId) => userId === 'dragan');
  await service.deliver(await service.save(prisma, [assigned]));

  expect(send).toHaveBeenCalledExactlyOnceWith([
    { userId: 'dragan', message: { notification: { id: '1', ...sent }, unread: 4 } },
  ]);
});

test('nothing is counted when nobody is online', async () => {
  isOnline.mockReturnValue(false);
  await service.deliver(await service.save(prisma, [assigned]));

  expect(table.groupBy).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

test('a failure while sending does not reach the one who made the change', async () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
  send.mockRejectedValueOnce(new Error('test'));

  await expect(service.deliver(await service.save(prisma, [assigned]))).resolves.toBeUndefined();
  expect(log).toHaveBeenCalledOnce();
});

test('reading keeps the first time and works only for the owner', async () => {
  table.findFirst.mockResolvedValueOnce({ id: '1' });
  await service.read('ana', '1');
  expect(table.updateMany).toHaveBeenCalledExactlyOnceWith({
    where: { id: '1', userId: 'ana', readAt: null },
    data: { readAt: now },
  });

  table.findFirst.mockResolvedValueOnce(null);
  await expect(service.read('ana', '2')).rejects.toThrow('NOT_FOUND');
  expect(table.updateMany).toHaveBeenCalledOnce();
});
