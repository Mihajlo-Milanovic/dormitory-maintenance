import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, expect, test, vi } from 'vitest';
import { Access } from './access.decorator.js';
import { AccessGuard, type RequestWithUser } from './access.guard.js';
import type { SessionService } from './session.service.js';

class Endpoints {
  @Access('public')
  open() {}

  @Access('logged-in')
  loggedIn() {}

  @Access(['admin', 'dorm_manager'])
  managers() {}

  forgotten() {}
}

const find = vi.fn();
const sendCookie = vi.fn();
const guard = new AccessGuard(new Reflector(), { find, sendCookie } as unknown as SessionService);

function check(
  name: keyof Endpoints,
  request: Partial<RequestWithUser> = { cookies: { session: 'token' } },
): Promise<boolean> {
  return guard.canActivate({
    getHandler: () => Object.getOwnPropertyDescriptor(Endpoints.prototype, name)?.value as unknown,
    getClass: () => Endpoints,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => 'response' }),
  } as ExecutionContext);
}

beforeEach(() => {
  vi.clearAllMocks();
  find.mockResolvedValue(undefined);
});

test('lets everyone use a public endpoint', async () => {
  expect(await check('open', { cookies: {} })).toBe(true);
});

test('refuses an endpoint without a rule, also for a logged-in user', async () => {
  find.mockResolvedValue({ user: { role: 'admin' }, renewed: false });

  await expect(check('forgotten')).rejects.toThrow('FORBIDDEN');
});

test('refuses a visitor on all other endpoints', async () => {
  await expect(check('loggedIn', { cookies: {} })).rejects.toThrow('NOT_LOGGED_IN');
  await expect(check('managers', { cookies: {} })).rejects.toThrow('NOT_LOGGED_IN');
  expect(find).not.toHaveBeenCalled();
});

test('refuses a session that is not valid', async () => {
  await expect(check('loggedIn')).rejects.toThrow('NOT_LOGGED_IN');
});

test('checks the role and passes the user to the endpoint', async () => {
  const user = { role: 'dorm_manager' };
  find.mockResolvedValue({ user, renewed: false });
  const request: Partial<RequestWithUser> = { cookies: { session: 'token' } };

  expect(await check('managers', request)).toBe(true);
  expect(request.user).toBe(user);
  expect(sendCookie).not.toHaveBeenCalled();
});

test('refuses another role', async () => {
  find.mockResolvedValue({ user: { role: 'student' }, renewed: false });

  expect(await check('loggedIn')).toBe(true);
  await expect(check('managers')).rejects.toThrow('FORBIDDEN');
});

test('sends the cookie again when the session is renewed', async () => {
  find.mockResolvedValue({ user: { role: 'student' }, renewed: true });

  await check('loggedIn');

  expect(sendCookie).toHaveBeenCalledExactlyOnceWith('response', 'token');
});
