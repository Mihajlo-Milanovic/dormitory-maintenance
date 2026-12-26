import { expect, test } from '@playwright/test';
import { createAccount, createRoom, PASSWORD } from './support/data';
import { newestLink } from './support/mail';
import { logIn } from './support/pages';

test('the dorm manager corrects a mistyped email', async ({ page }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  const room = await createRoom(1);
  const student = await createAccount({ role: 'student', state: 'not_activated', room });
  const email = student.email.replace('@', '-correct@');

  // The first link went to the wrong address.
  await logIn(page, student.email);
  await page.getByRole('button', { name: 'Send a new activation link' }).click();
  const oldLink = await newestLink(student.email);

  await logIn(page, manager.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/accounts/${student.id}`);
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`an activation link was sent to ${email}`)).toBeVisible();

  // The same account and room
  await expect(page).toHaveURL(`/accounts/${student.id}`);
  await expect(page.getByRole('link', { name: room.number })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  await page.goto(oldLink);
  await page.getByLabel('Choose a password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Activate' }).click();
  await expect(page.getByText('This link has expired or has already been used.')).toBeVisible();

  await page.goto(await newestLink(email));
  await page.getByLabel('Choose a password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Activate' }).click();
  await expect(page.getByText('Your account is activated.')).toBeVisible();
});
