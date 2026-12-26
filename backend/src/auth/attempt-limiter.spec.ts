import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { AppError } from '../common/app-error.js';
import { AttemptLimiter } from './attempt-limiter.js';

const ADDRESS = '10.0.0.1';
let time: number;
let limiter: AttemptLimiter;
const warn = vi.spyOn(Logger.prototype, 'warn');

beforeEach(() => {
  time = Date.parse('2026-12-26T12:00:00Z');
  warn.mockReset().mockReturnValue();
  limiter = new AttemptLimiter(
    { now: () => new Date(time) },
    {
      LOGIN_LIMIT_EMAIL: 5,
      LOGIN_LIMIT_ADDRESS: 20,
      LOGIN_LIMIT_MINUTES: 15,
      LOGIN_DELAY_SECONDS: 60,
      LINK_LIMIT_EMAIL: 3,
      LINK_LIMIT_ADDRESS: 10,
      EMAIL_CHANGE_LIMIT: 3,
      LINK_LIMIT_MINUTES: 60,
      ADDRESS_BLOCK_MINUTES: 5,
    },
  );
});

const wait = (seconds: number) => (time += seconds * 1000);

/** Seconds to wait, or 0 when the action was allowed. */
function secondsToWait(action: () => unknown): number {
  try {
    action();
    return 0;
  } catch (error) {
    const { body } = error as AppError;
    return body.code === 'TOO_MANY_ATTEMPTS' ? body.details.retryAfterSeconds : NaN;
  }
}
const login = (email = 'ana@dorm.rs', address = ADDRESS) =>
  secondsToWait(() => limiter.countLogin(email, address));
const times = (count: number, action: (index: number) => unknown) =>
  Array.from({ length: count }, (_, index) => action(index));

describe('failed logins for one email', () => {
  test('the delay grows from 5 seconds to at most 60', () => {
    expect(times(5, () => login())).toEqual([0, 0, 0, 0, 0]);

    for (const delay of [5, 10, 20, 40, 60, 60]) {
      expect(login()).toBe(delay);
      wait(delay - 1);
      expect(login()).toBe(1);
      wait(1);
      expect(login()).toBe(0);
    }
  });

  test('do not delay another email', () => {
    times(5, () => login());

    expect(login('marko@dorm.rs')).toBe(0);
  });

  test('are forgotten 15 minutes after they happened', () => {
    times(4, () => login());
    wait(14 * 60);
    login();
    expect(login()).toBe(5);

    wait(60);
    expect(times(4, () => login())).toEqual([0, 0, 0, 0]);
    expect(login()).toBe(5);
  });

  test('are cleared by a successful login', () => {
    times(4, () => login());
    limiter.countLogin('ana@dorm.rs', ADDRESS).succeeded();

    expect(times(5, () => login())).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('failed logins from one network address', () => {
  const others = (count: number) => times(count, (index) => login(`user${index}@dorm.rs`));

  test('block it for 5 minutes, and then the count starts from zero', () => {
    expect(others(20).every((seconds) => seconds === 0)).toBe(true);

    expect(login('new@dorm.rs')).toBe(300);
    expect(warn).toHaveBeenCalledOnce();
    expect(login('new@dorm.rs', '10.0.0.2')).toBe(0);

    wait(299);
    expect(login('new@dorm.rs')).toBe(1);
    wait(1);
    expect(login('new@dorm.rs')).toBe(0);
    expect(times(19, (index) => login(`next${index}@dorm.rs`)).some(Boolean)).toBe(false);
    expect(login('last@dorm.rs')).toBe(300);
  });

  test('do not include successful logins', () => {
    times(50, (index) => limiter.countLogin(`user${index}@dorm.rs`, ADDRESS).succeeded());

    expect(login()).toBe(0);
  });

  test('do not include attempts refused because of the email', () => {
    times(5, () => login());
    times(50, () => login());

    expect(others(15).some(Boolean)).toBe(false);
    expect(login('new@dorm.rs')).toBe(300);
  });

  test('count IPv6 addresses by their first 64 bits', () => {
    times(20, (index) => login(`user${index}@dorm.rs`, `2001:db8:1:2::${index}`));

    expect(login('new@dorm.rs', '2001:db8:1:2:ffff::1')).toBe(300);
    expect(login('new@dorm.rs', '2001:db8:1:3::1')).toBe(0);
  });

  test('count an IPv4 address written as IPv6 as the same address', () => {
    times(20, (index) => login(`user${index}@dorm.rs`, '::ffff:10.0.0.1'));

    expect(login('new@dorm.rs')).toBe(300);
  });
});

describe('links', () => {
  test('only 3 in an hour are sent to one email, without an error', () => {
    expect(times(5, () => limiter.countLink('ana@dorm.rs', ADDRESS))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);

    wait(60 * 60);
    expect(limiter.countLink('ana@dorm.rs', ADDRESS)).toBe(true);
  });

  test('too many from one address block links, but not logins', () => {
    times(10, () => limiter.countLink('ana@dorm.rs', ADDRESS));

    expect(secondsToWait(() => limiter.countLink('marko@dorm.rs', ADDRESS))).toBe(300);
    expect(login()).toBe(0);
  });

  test('only 3 email changes in an hour are allowed for one account', () => {
    times(3, () => limiter.countEmailChange('user'));
    wait(60);

    expect(secondsToWait(() => limiter.countEmailChange('user'))).toBe(59 * 60);
    expect(secondsToWait(() => limiter.countEmailChange('other'))).toBe(0);
  });
});

test('old counters are removed from memory', () => {
  times(21, (index) => login(`user${index}@dorm.rs`));
  limiter.countLink('ana@dorm.rs', ADDRESS);
  limiter.countEmailChange('user');
  expect(limiter.size).toBeGreaterThan(0);

  wait(60 * 60);
  limiter.removeOld();

  expect(limiter.size).toBe(0);
});
