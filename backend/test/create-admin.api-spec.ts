import { expect, test } from 'vitest';
import { createAdmin } from '../src/cli/create-admin.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createUser, logIn } from './support/accounts.js';
import { useTestApp } from './support/app.js';

const app = useTestApp();
const EMAIL = 'boss@dorm.test';

/** Runs the command with only the two settings it needs, so without any for email. */
async function run(email = EMAIL, firstName = 'Aca') {
  const lines: string[] = [];
  const { DATABASE_URL, APP_URL } = app().config;
  const exitCode = await createAdmin(
    ['--first-name', firstName, '--last-name', 'Adminić', '--email', email],
    { DATABASE_URL, APP_URL },
    (line) => lines.push(line),
  );
  const link = lines.find((line) => line.startsWith('http'));
  return { exitCode, lines, link, token: link?.split('#token=')[1] ?? '' };
}

async function activate(token: string): Promise<number> {
  const body = { token, password: 'my new password', preferredLocale: 'en' };
  return (await app().post('/auth/activate', body)).status;
}

const accounts = () => app().nest.get(PrismaService).user.findMany();

test('creates an administrator and prints the link', async () => {
  const { exitCode, link, token } = await run(' Boss@dorm.test');

  expect(exitCode).toBe(0);
  expect(link).toMatch(/^http:\/\/localhost:4200\/activate#token=[\w-]{43}$/);
  expect(await accounts()).toMatchObject([
    { firstName: 'Aca', email: EMAIL, role: 'admin', activatedAt: null },
  ]);
  expect(app().mail.to(EMAIL)).toEqual([]);
  expect(
    await app()
      .nest.get(PrismaService)
      .emailToken.count({ where: { sentAt: null } }),
  ).toBe(0);

  expect(await activate(token)).toBe(204);
  await logIn(app(), EMAIL, 'my new password');
});

test('prints a new link for an administrator who is not activated', async () => {
  const first = await run();
  const second = await run();

  expect(second.exitCode).toBe(0);
  expect(await accounts()).toHaveLength(1);
  expect(await activate(first.token)).toBe(400);
  expect(await activate(second.token)).toBe(204);
});

test.each([
  ['an activated administrator', { role: 'admin' }],
  ['another role', { role: 'porter', activatedAt: null, passwordHash: null }],
  [
    'a deactivated administrator',
    { role: 'admin', activatedAt: null, passwordHash: null, deactivatedAt: new Date() },
  ],
] as const)('changes nothing for %s', async (_, data) => {
  const before = await createUser(app(), { email: EMAIL, ...data });

  const { exitCode, lines, link } = await run(EMAIL, 'Other');

  expect(exitCode).toBe(1);
  expect(link).toBeUndefined();
  expect(lines.join('\n')).toContain('already uses');
  expect(await accounts()).toEqual([before]);
  expect(await app().nest.get(PrismaService).emailToken.count()).toBe(0);
});

test('explains what is wrong with the arguments', async () => {
  const lines: string[] = [];
  const print = (line: string) => lines.push(line);

  expect(await createAdmin(['--first-name', 'Aca', '--email', 'boss'], {}, print)).toBe(1);
  expect(lines).toEqual([
    '--last-name: REQUIRED',
    '--email: EMAIL_INVALID',
    expect.stringContaining('Usage'),
  ]);
  expect(await createAdmin(['--name', 'Aca'], {}, print)).toBe(1);
});
