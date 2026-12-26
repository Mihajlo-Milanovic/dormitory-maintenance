import { expect, test } from '@playwright/test';
import { createAccount, PASSWORD } from './support/data';
import { newestLink } from './support/mail';
import { logIn } from './support/pages';

test('an administrator adds a porter, corrects the email, and the porter logs in', async ({
  page,
}) => {
  const admin = await createAccount({ role: 'admin' });
  const typo = admin.email.replace('@', '-typo@');
  const email = admin.email.replace('@', '-porter@');

  await logIn(page, admin.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Accounts' }).click();
  await page.getByRole('link', { name: 'New account' }).click();
  await page.getByLabel('Role').click();
  await page.getByRole('option', { name: 'Porter' }).click();
  await page.getByLabel('First name').fill('Petar');
  await page.getByLabel('Last name').fill('Petrović');
  await page.getByLabel('Email').fill(typo);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(`an activation link was sent to ${typo}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Petar Petrović' })).toBeVisible();
  await expect(page.getByText('Not activated')).toBeVisible();
  const oldLink = await newestLink(typo);

  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`an activation link was sent to ${email}`)).toBeVisible();
  // Back does not open the form again.
  await page.goBack();
  await expect(page).not.toHaveURL(/edit|new/);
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
  await logIn(page, email);
  await expect(page.getByRole('heading', { name: 'Hello, Petar' })).toBeVisible();
});

test('the filters stay after opening an account and going back', async ({ page }) => {
  const admin = await createAccount({ role: 'admin' });
  const porter = await createAccount({ role: 'porter', state: 'deactivated' });
  await logIn(page, admin.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/accounts?search=${porter.email}`);

  await page.getByLabel('Status').click();
  await page.getByRole('option', { name: 'Deactivated' }).click();
  await expect(page).toHaveURL(/status=deactivated/);
  await page.getByRole('link', { name: 'Test Testić' }).click();
  await expect(page.getByRole('button', { name: 'Reactivate' })).toBeVisible();
  await page.goBack();

  await expect(page).toHaveURL(/status=deactivated/);
  await expect(page.getByLabel('Search by name or email')).toHaveValue(porter.email);
  await expect(page.getByText('1–1 of 1')).toBeVisible();
});
