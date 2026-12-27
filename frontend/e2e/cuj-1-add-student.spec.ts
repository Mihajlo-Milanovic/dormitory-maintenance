import { expect, test } from '@playwright/test';
import { createAccount, createRoom, PASSWORD } from './support/data';
import { newestLink } from './support/mail';
import { logIn } from './support/pages';

test('the dorm manager adds a student', async ({ page }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  const room = await createRoom(2);
  await createAccount({ role: 'student', room });
  const full = await createRoom(1);
  await createAccount({ role: 'student', room: full });
  const email = manager.email.replace('@', '-student@');

  await logIn(page, manager.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Accounts' }).click();
  await page.getByRole('link', { name: 'New account' }).click();
  await page.getByLabel('First name').fill('Mina');
  await page.getByLabel('Last name').fill('Marić');
  await page.getByLabel('Email').fill(email);

  // A room without a free bed is not offered.
  const field = page.getByRole('combobox', { name: 'Room' });
  await field.fill(full.number);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('There is no room with this number and a free bed.')).toBeVisible();

  await field.fill(room.number.slice(0, -1));
  await page.getByRole('option', { name: `${room.number} · 1/2 occupied` }).click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Mina Marić' })).toBeVisible();
  await expect(page.getByText(`an activation link was sent to ${email}`)).toBeVisible();

  // The bed is taken.
  await page.getByRole('link', { name: room.number }).click();
  await expect(page.getByText('2/2 occupied')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Mina Marić' })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  await page.goto(await newestLink(email));
  await page.getByLabel('Choose a password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Activate' }).click();
  await expect(page.getByText('Your account is activated.')).toBeVisible();
  await logIn(page, email);
  await expect(page.getByRole('heading', { name: 'Hello, Mina' })).toBeVisible();
});
