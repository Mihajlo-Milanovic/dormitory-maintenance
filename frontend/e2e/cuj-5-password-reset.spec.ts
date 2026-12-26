import { expect, test } from '@playwright/test';
import { createAccount, PASSWORD } from './support/data';
import { newestLink } from './support/mail';
import { logIn } from './support/pages';

test('a user resets a password', async ({ page, browser }) => {
  const account = await createAccount({ role: 'student' });
  const password = 'my new password';

  // The user is still logged in on another device.
  const otherDevice = await browser.newPage();
  await logIn(otherDevice, account.email);
  await expect(otherDevice).toHaveURL('/');

  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Email').fill(account.email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText(`an activated account for ${account.email}`)).toBeVisible();

  const link = await newestLink(account.email);
  await page.goto(link);
  await page.getByLabel('New password').fill(password);
  await page.getByRole('button', { name: 'Save the password' }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByText('Your password was changed.')).toBeVisible();

  // The earlier session has ended.
  await otherDevice.reload();
  await expect(otherDevice).toHaveURL('/login');
  await otherDevice.close();

  // The old password does not work, the new one does.
  await logIn(page, account.email, PASSWORD);
  await expect(page.getByText('The email or password is wrong.')).toBeVisible();
  await logIn(page, account.email, password);
  await expect(page.getByRole('heading', { name: 'Hello, Test' })).toBeVisible();

  // The link cannot be used again, also by someone who is logged in.
  await page.goto(link);
  await page.getByLabel('New password').fill('another password');
  await page.getByRole('button', { name: 'Save the password' }).click();
  await expect(page.getByText('This link has expired or has already been used.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Request a new link' })).toBeVisible();
});
