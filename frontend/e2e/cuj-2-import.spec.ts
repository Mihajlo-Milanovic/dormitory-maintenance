import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createAccount, createRoom, query } from './support/data';
import { newestLink } from './support/mail';
import { logIn } from './support/pages';

test('the dorm manager imports 100 students', async ({ page }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  const full = await createRoom(1);
  await createAccount({ role: 'student', room: full });
  const rooms = await Promise.all(Array.from({ length: 10 }, () => createRoom(10)));

  const prefix = manager.email.split('@')[0] ?? '';
  const emailOf = (index: number) => `${prefix}-import${index}@dorm.test`;
  /** The header is row 1, so the first student is in row 2. */
  const file = (wrongRooms: Record<number, string> = {}) => ({
    name: 'students.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      [
        'firstName;lastName;email;roomNumber',
        ...Array.from({ length: 100 }, (_, index) => {
          const number = wrongRooms[index + 2] ?? rooms[index % 10]?.number;
          return `Đorđe;Uvozić;${emailOf(index)};${number}`;
        }),
      ].join('\r\n'),
    ),
  });
  const imported = async () => {
    const [row] = await query<{ total: number; sent: number }>(
      `SELECT count(*)::int AS total, count("sentAt")::int AS sent
       FROM "EmailToken" JOIN "User" ON "User".id = "userId" WHERE email LIKE $1`,
      [`${prefix}-import%`],
    );
    return row;
  };

  await logIn(page, manager.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Accounts' }).click();
  await page.getByRole('link', { name: 'Import students' }).click();
  const field = page.locator('input[type=file]');
  await field.setInputFiles(file({ 12: 'NONE', 40: full.number }));
  await page.getByRole('button', { name: 'Import' }).click();

  await expect(page.getByText('Nothing was imported.')).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveText([
    /^\s*12\s*roomNumber\s*This room does not exist\.\s*$/,
    /^\s*40\s*roomNumber\s*This room does not have enough free beds/,
  ]);
  expect(await imported()).toEqual({ total: 0, sent: 0 });

  // The corrected file has the same name.
  await field.setInputFiles(file());
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: '100 students were imported.' })).toBeVisible();
  await expect.poll(imported).toEqual({ total: 100, sent: 100 });
  expect(await newestLink(emailOf(99))).toContain('/activate#token=');

  await page.getByRole('link', { name: 'Accounts whose email was not sent' }).click();
  await page.getByLabel('Search by name or email').fill(`${prefix}-import`);
  await expect(page.getByText('No accounts were found.')).toBeVisible();
  await page.getByLabel('Only accounts whose activation email was not sent').uncheck();
  await expect(page.getByRole('link', { name: 'Đorđe Uvozić' })).toHaveCount(25);
  await expect(page.getByText('of 100')).toBeVisible();

  const [room] = rooms;
  await page.getByRole('navigation').getByRole('link', { name: 'Rooms' }).click();
  await page.getByRole('link', { name: room?.number }).click();
  // The list is closed. All ten rooms in it are full too.
  await expect(page.getByRole('heading', { name: `Room ${room?.number}` })).toBeVisible();
  await expect(page.getByText('10/10 occupied')).toBeVisible();
});

test('the example file can be downloaded', async ({ page }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  await logIn(page, manager.email);
  await expect(page).toHaveURL('/');
  await page.goto('/accounts/import');

  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download an example file' }).click();
  const text = await readFile(await (await download).path(), 'utf8');
  expect(text).toContain('firstName;lastName;email;roomNumber');
});
