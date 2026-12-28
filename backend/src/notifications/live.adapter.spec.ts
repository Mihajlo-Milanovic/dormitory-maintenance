import type { INestApplicationContext } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { beforeEach, expect, test, vi } from 'vitest';
import { LiveAdapter } from './live.adapter.js';

const APP_URL = 'https://dorm.example';
const session = { id: 'session', userId: 'ana' };
const peek = vi.fn();
const adapter = new LiveAdapter({} as INestApplicationContext, { peek }, { APP_URL });
const find = (headers: Record<string, string>) =>
  adapter.findSession({ headers } as unknown as IncomingMessage);

beforeEach(() => {
  vi.clearAllMocks();
  peek.mockResolvedValue(session);
});

test('finds the session by its cookie', async () => {
  const cookie = 'theme=dark; session=token';

  expect(await find({ origin: APP_URL, cookie })).toEqual(session);
  expect(peek).toHaveBeenCalledExactlyOnceWith('token');
});

test.each([
  ['another website', { origin: 'https://evil.example', cookie: 'session=token' }],
  ['a similar address', { origin: `${APP_URL}.evil.example`, cookie: 'session=token' }],
  ['no address', { cookie: 'session=token' }],
  ['no cookie', { origin: APP_URL }],
  ['another cookie', { origin: APP_URL, cookie: 'other=token' }],
  ['a cookie that is not text', { origin: APP_URL, cookie: 'session=j:{"a":1}' }],
])('%s is refused without asking the database', async (_, headers) => {
  expect(await find(headers)).toBeUndefined();
  expect(peek).not.toHaveBeenCalled();
});

test('an ended session is refused', async () => {
  peek.mockResolvedValue(undefined);

  expect(await find({ origin: APP_URL, cookie: 'session=token' })).toBeUndefined();
});
