import { expect, test } from '@playwright/test';
import { createAccount, createExpiredActivationLink } from './support/data';
import { newestLink } from './support/mail';
import { logIn } from './support/pages';

test('a student activates an account with an expired link', async ({ page }) => {
  const account = await createAccount({ role: 'student', state: 'not_activated' });
  const password = 'my new password';

  // The link from five days ago does not work any more.
  await page.goto(await createExpiredActivationLink(account));
  await page.getByLabel('Choose a password').fill(password);
  await page.getByRole('button', { name: 'Activate' }).click();
  await expect(page.getByText('This link has expired or has already been used.')).toBeVisible();
  await page.getByRole('link', { name: 'Go to login' }).click();
  await expect(page).toHaveURL('/login');

  // Login offers a new one, and it goes only to the address on the account.
  await logIn(page, account.email, password);
  await expect(page.getByText('Your account is not activated.')).toBeVisible();
  await page.getByRole('button', { name: 'Send a new activation link' }).click();
  await expect(page.getByText(`a new link is on its way to ${account.email}`)).toBeVisible();

  // The language chosen here is kept after login.
  await page.goto(await newestLink(account.email));
  await page.getByRole('radio', { name: 'Srpski' }).click();
  await page.getByLabel('Izaberite lozinku').fill(password);
  await page.getByRole('button', { name: 'Aktiviraj' }).click();
  await expect(page.getByText('Vaš nalog je aktiviran.')).toBeVisible();

  await page.getByRole('link', { name: 'Idi na prijavu' }).click();
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Lozinka').fill(password);
  await page.getByRole('button', { name: 'Prijavi se' }).click();
  await expect(page.getByRole('heading', { name: 'Zdravo, Test' })).toBeVisible();
});
