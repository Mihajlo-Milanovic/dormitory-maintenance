import type { LiveNotification } from '@dormitory/shared';
import { Logger } from '@nestjs/common';
import type { Socket } from 'socket.io';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { SessionService } from '../auth/session.service.js';
import { LiveGateway } from './live.gateway.js';

const message = { unread: 1 } as LiveNotification;
const stillValid = vi.fn();
let gateway: LiveGateway;

function connect(id: string, userId: string) {
  const socket = { request: { session: { id, userId } }, emit: vi.fn(), disconnect: vi.fn() };
  gateway.handleConnection(socket as unknown as Socket);
  return socket;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  stillValid.mockImplementation((ids: string[]) => Promise.resolve(new Set(ids)));
  gateway = new LiveGateway({ stillValid } as unknown as SessionService);
});
afterEach(() => {
  gateway.onModuleDestroy();
  vi.useRealTimers();
});

test('sends to all devices of the recipient and to nobody else', async () => {
  const phone = connect('1', 'ana');
  const computer = connect('2', 'ana');
  const other = connect('3', 'dragan');
  await gateway.send([{ userId: 'ana', message }]);

  expect(phone.emit).toHaveBeenCalledExactlyOnceWith('notification', message);
  expect(computer.emit).toHaveBeenCalledExactlyOnceWith('notification', message);
  expect(other.emit).not.toHaveBeenCalled();
  expect(stillValid).toHaveBeenCalledExactlyOnceWith(['1', '2']);
});

test('a session that has ended gets nothing and is closed', async () => {
  const ended = connect('1', 'ana');
  const valid = connect('2', 'ana');
  stillValid.mockResolvedValue(new Set(['2']));
  await gateway.send([{ userId: 'ana', message }]);

  expect(ended.emit).not.toHaveBeenCalled();
  expect(ended.disconnect).toHaveBeenCalledExactlyOnceWith(true);
  expect(valid.emit).toHaveBeenCalledOnce();
});

test('nothing is sent when the sessions cannot be checked', async () => {
  const socket = connect('1', 'ana');
  stillValid.mockRejectedValue(new Error('test'));

  await expect(gateway.send([{ userId: 'ana', message }])).rejects.toThrow('test');
  expect(socket.emit).not.toHaveBeenCalled();
});

test('checks all connections every minute, also after a failed check', async () => {
  const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
  gateway.onModuleInit();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(stillValid).not.toHaveBeenCalled(); // nobody is connected

  const socket = connect('1', 'ana');
  stillValid.mockRejectedValueOnce(new Error('test'));
  await vi.advanceTimersByTimeAsync(60_000);
  expect(log).toHaveBeenCalledOnce();
  expect(socket.disconnect).not.toHaveBeenCalled();

  stillValid.mockResolvedValueOnce(new Set());
  await vi.advanceTimersByTimeAsync(60_000);
  expect(socket.disconnect).toHaveBeenCalledOnce();
  expect(gateway.isOnline('ana')).toBe(false);
});

test('knows who is online', () => {
  const socket = connect('1', 'ana');
  expect(gateway.isOnline('ana')).toBe(true);
  expect(gateway.isOnline('dragan')).toBe(false);

  gateway.handleDisconnect(socket as unknown as Socket);
  expect(gateway.isOnline('ana')).toBe(false);
});
