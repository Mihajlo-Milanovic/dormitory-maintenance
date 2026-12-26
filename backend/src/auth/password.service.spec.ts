import { expect, test, vi } from 'vitest';
import { PasswordService } from './password.service.js';

const service = new PasswordService();

test('accepts only the right password', async () => {
  const hash = await service.hash('correct password');

  expect(await service.check(hash, 'correct password')).toBe(true);
  expect(await service.check(hash, 'Correct password')).toBe(false);
});

test('uses Argon2id with the agreed settings and a different salt each time', async () => {
  const hash = await service.hash('password');

  expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  expect(await service.hash('password')).not.toBe(hash);
});

test('checks a hash even when there is no account', async () => {
  const hash = vi.spyOn(service, 'hash');

  expect(await service.check(null, 'password')).toBe(false);
  expect(await service.check(undefined, 'password')).toBe(false);
  expect(hash).toHaveBeenCalledOnce();
});
