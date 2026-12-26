import { expect, test } from '@playwright/test';
import { createAccount, PASSWORD } from './support/data';
import { newestLink, newestSubject } from './support/mail';
import { logIn } from './support/pages';

test('a user changes their email address', async ({ page }) => {
  const account = await createAccount({ role: 'janitor' });
  // The search for emails also finds longer addresses, so the new one must not contain the old one.
  const newEmail = account.email.replace('@', '-new@');

  await logIn(page, account.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByText(`You log in with ${account.email}.`)).toBeVisible();
  await page.getByLabel('New email address').fill(newEmail);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText(`We sent a link to ${newEmail}.`)).toBeVisible();

  // Someone who does not know the password cannot finish the change.
  await page.goto(await newestLink(newEmail));
  await page.getByLabel('Current password').fill('a guess');
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('The password is wrong.')).toBeVisible();

  // The owner can, and is then sent to login, although this browser was logged in.
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page).toHaveURL('/login');
  await expect(page.getByText('Your email address was changed.')).toBeVisible();
  expect(await newestSubject(account.email)).toBe('Your email address was changed');

  await logIn(page, account.email);
  await expect(page.getByText('The email or password is wrong.')).toBeVisible();
  await logIn(page, newEmail);
  await expect(page.getByRole('heading', { name: 'Hello, Test' })).toBeVisible();
});

test('whoever manages an account cannot change its email after activation', async ({
  page,
  baseURL,
}) => {
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const janitor = await createAccount({ role: 'janitor' });
  await logIn(page, supervisor.email);
  await expect(page).toHaveURL('/');

  await page.goto(`/accounts/${janitor.id}/edit`);
  await expect(page.getByLabel('Email')).toHaveValue(janitor.email);
  await expect(page.getByLabel('Email')).toBeDisabled();

  const response = await page.request.patch(`/api/accounts/${janitor.id}`, {
    headers: { Origin: baseURL ?? '' },
    data: { email: supervisor.email.replace('@', '-other@') },
  });
  expect(response.status()).toBe(409);
  expect(await response.json()).toEqual({ code: 'ACCOUNT_ALREADY_ACTIVATED' });
});

test('an email change that is not confirmed changes nothing', async ({ page }) => {
  const account = await createAccount({ role: 'student' });
  await logIn(page, account.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('New email address').fill(`new-${account.email}`);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByText('We sent a link to')).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  await logIn(page, account.email);
  await expect(page).toHaveURL('/');
});

test('the language in the settings is kept on the account', async ({ page, browser }) => {
  const account = await createAccount({ role: 'porter' });
  await logIn(page, account.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();

  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('radio', { name: 'Srpski' }).click();
  await expect(page.getByRole('heading', { name: 'Podešavanja' })).toBeVisible();
  expect((await saved).status()).toBe(200);

  // Another device starts in English and changes to Serbian after login.
  const otherDevice = await browser.newPage();
  await logIn(otherDevice, account.email);
  await expect(otherDevice.getByRole('heading', { name: 'Zdravo, Test' })).toBeVisible();
  await otherDevice.close();
});
