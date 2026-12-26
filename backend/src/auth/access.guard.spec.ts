import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { expect, test } from 'vitest';
import { Access } from './access.decorator.js';
import { AccessGuard } from './access.guard.js';

class Endpoints {
  @Access('public')
  open() {}

  @Access('logged-in')
  loggedIn() {}

  @Access(['admin'])
  admin() {}

  forgotten() {}
}

function check(name: keyof Endpoints): boolean {
  const context = {
    getHandler: () => Object.getOwnPropertyDescriptor(Endpoints.prototype, name)?.value as unknown,
    getClass: () => Endpoints,
  } as ExecutionContext;
  return new AccessGuard(new Reflector()).canActivate(context);
}

test('lets everyone use a public endpoint', () => {
  expect(check('open')).toBe(true);
});

test('refuses an endpoint without a rule', () => {
  expect(() => check('forgotten')).toThrow('FORBIDDEN');
});

test('refuses a visitor on all other endpoints', () => {
  expect(() => check('loggedIn')).toThrow('NOT_LOGGED_IN');
  expect(() => check('admin')).toThrow('NOT_LOGGED_IN');
});
