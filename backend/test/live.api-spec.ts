import type { NotificationList, NotificationPayloads } from '@dormitory/shared';
import { setTimeout as wait } from 'node:timers/promises';
import { expect, test, vi } from 'vitest';
import { LiveGateway } from '../src/notifications/live.gateway.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createCaller, createJanitor, logIn, readAnswer } from './support/accounts.js';
import { useTestApp } from './support/app.js';
import { connectLive, type LiveConnection } from './support/live.js';
import { REPORT } from './support/reports.js';

const app = useTestApp();

/** Someone creates a report, so all supervisors are notified. */
async function announce(title = 'Tap'): Promise<void> {
  const { headers } = await createCaller(app(), 'student');
  const answer = await app().post('/reports', { ...REPORT, title }, headers);
  expect(answer.status).toBe(201);
}

const titles = ({ messages }: LiveConnection) =>
  messages.map(
    ({ notification }) => (notification.payload as NotificationPayloads['report_created']).title,
  );

const closed = async ({ socket }: LiveConnection) => {
  await vi.waitFor(() => {
    expect(socket.connected).toBe(false);
  });
};

test('a notification arrives on all devices of the recipient, and only there', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  const phone = await connectLive(app(), supervisor.headers);
  const computer = await connectLive(app(), {
    Cookie: await logIn(app(), supervisor.user.email),
  });
  const electrician = await connectLive(
    app(),
    (await createJanitor(app(), ['electrical'])).headers,
  );
  await announce('First');
  await announce('Second');

  for (const device of [phone, computer]) {
    await vi.waitFor(() => {
      expect(titles(device)).toEqual(['First', 'Second']);
    });
    expect(device.messages.map(({ unread }) => unread)).toEqual([1, 2]);
  }
  expect(electrician.messages).toEqual([]);

  // The same as in the list.
  const answer = await app().request('/notifications', { headers: supervisor.headers });
  const { items } = await readAnswer<NotificationList>(answer);
  expect(phone.messages.map(({ notification }) => notification)).toEqual(items.toReversed());
});

test('only a page of the application with a session can connect', async () => {
  const { headers } = await createCaller(app(), 'student');

  await expect(connectLive(app(), {})).rejects.toThrow();
  await expect(connectLive(app(), { Cookie: 'session=wrong' })).rejects.toThrow();
  await expect(connectLive(app(), { ...headers, Origin: 'http://evil.test' })).rejects.toThrow();
  await expect(connectLive(app(), headers, 'polling')).rejects.toThrow();
  await expect(connectLive(app(), headers)).resolves.toBeDefined();

  app().clock.advance({ days: 8 });
  await expect(connectLive(app(), headers)).rejects.toThrow();
});

test('connecting does not renew the session', async () => {
  const { user, headers } = await createCaller(app(), 'student');
  const sessions = app().nest.get(PrismaService).session;
  const before = await sessions.findFirstOrThrow({ where: { userId: user.id } });

  app().clock.advance({ days: 3 });
  await connectLive(app(), headers);
  const after = await sessions.findFirstOrThrow({ where: { userId: user.id } });
  expect(after.lastUsedAt).toEqual(before.lastUsedAt);
});

test.each<[string, (user: { id: string; email: string }, headers: { Cookie: string }) => unknown]>([
  ['logging out', (_, headers) => app().post('/auth/logout', {}, headers)],
  [
    'a password reset',
    async ({ email }) => {
      await app().post('/auth/password-reset/request', { email });
      await vi.waitFor(() => app().mail.newestToken(email));
      const token = app().mail.newestToken(email);
      const answer = await app().post('/auth/password-reset/confirm', {
        token,
        password: 'another password',
      });
      expect(answer.status).toBeLessThan(300);
    },
  ],
  [
    'deactivation',
    async ({ id }) => {
      const admin = await createCaller(app(), 'admin');
      const answer = await app().post(`/accounts/${id}/deactivate`, {}, admin.headers);
      expect(answer.status).toBe(200);
    },
  ],
  [
    '7 days without a request',
    () => {
      app().clock.advance({ days: 8 });
    },
  ],
])('after %s nothing more arrives', async (_, end) => {
  const { user, headers } = await createCaller(app(), 'janitor_supervisor');
  const connection = await connectLive(app(), headers);
  await end(user, headers);

  await announce();
  // A deactivated user is not a recipient, so only the regular check finds the connection.
  await app().nest.get(LiveGateway).closeEnded();
  await closed(connection);
  expect(connection.messages).toEqual([]);
});

test('the check closes only the connections whose session has ended', async () => {
  const { user, headers } = await createCaller(app(), 'janitor_supervisor');
  const ended = await connectLive(app(), headers);
  const other = await connectLive(app(), { Cookie: await logIn(app(), user.email) });
  await app().post('/auth/logout', {}, headers);

  await app().nest.get(LiveGateway).closeEnded();
  await closed(ended);
  expect(other.socket.connected).toBe(true);
  await announce();
  await vi.waitFor(() => {
    expect(titles(other)).toEqual(['Tap']);
  });
});

test('messages from the browser change nothing', async () => {
  const supervisor = await createCaller(app(), 'janitor_supervisor');
  const sender = await connectLive(app(), (await createCaller(app(), 'student')).headers);
  const receiver = await connectLive(app(), supervisor.headers);

  let answered = false;
  sender.socket.emit('notification', { unread: 9 }, () => {
    answered = true;
  });
  await wait(200);
  expect(answered).toBe(false);
  expect(receiver.messages).toEqual([]);
  expect(sender.socket.connected).toBe(true);

  // A large one ends the connection of its sender.
  sender.socket.emit('notification', 'a'.repeat(2000));
  await closed(sender);
  await announce();
  await vi.waitFor(() => {
    expect(titles(receiver)).toEqual(['Tap']);
  });
});
