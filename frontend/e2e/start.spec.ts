import { expect, test } from '@playwright/test';
import { createAccount } from './support/data';
import { logIn } from './support/pages';

test('a visitor starts at login and can change the language', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL('/login');
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();

  await page.getByRole('radio', { name: 'Srpski' }).click();
  await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'sr-Latn-RS');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Prijava' })).toBeVisible();
});

test('every test account from the README can log in', async ({ page }) => {
  const accounts = {
    student: 'Student',
    janitor: 'Janitor',
    'janitor-supervisor': 'Janitor supervisor',
    porter: 'Porter',
    'dorm-manager': 'Dorm manager',
    admin: 'Administrator',
  };

  for (const [name, role] of Object.entries(accounts)) {
    await logIn(page, `${name}@dorm.test`);
    await expect(page.getByRole('heading', { name: 'Hello, ' })).toBeVisible();
    await expect(page.getByText(role, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL('/login');
  }
});

test('the login is kept after reloading and ends after logging out', async ({ page }) => {
  const account = await createAccount({ role: 'porter' });
  await logIn(page, account.email);
  await expect(page).toHaveURL('/');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Hello, Test' })).toBeVisible();
  await page.goto('/login');
  await expect(page).toHaveURL('/');

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  await page.goto('/');
  await expect(page).toHaveURL('/login');
});

test('a deactivated account is told so', async ({ page }) => {
  const account = await createAccount({ role: 'student', state: 'deactivated' });
  await logIn(page, account.email, 'any password');

  await expect(page.getByText('Your account is no longer valid.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send a new activation link' })).toBeHidden();
});

test('an unknown address shows a page with a link home', async ({ page }) => {
  await page.goto('/unknown');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveURL('/login');
});

test('pages fit the width of the screen', async ({ page }) => {
  async function expectToFit(): Promise<void> {
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, page.url()).toBe(0);
  }

  for (const address of [
    '/login',
    '/activate#token=x',
    '/activate',
    '/forgot-password',
    '/new-password#token=x',
    '/confirm-email#token=x',
    '/unknown',
  ]) {
    await page.goto(address);
    await expectToFit();
  }
  await logIn(page, 'janitor-supervisor@dorm.test');
  await expect(page).toHaveURL('/');
  await expectToFit();
  await page.goto('/settings');
  await expect(page.getByLabel('New email address')).toBeVisible();
  await expectToFit();

  await page.goto('/accounts');
  await expect(page.getByText('dragan', { exact: false }).first()).toBeVisible();
  await expectToFit();
  await page.getByRole('link', { name: 'Dragan Domarić' }).click();
  await expect(page.getByRole('heading', { name: 'Dragan Domarić' })).toBeVisible();
  await expectToFit();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('First name')).toHaveValue('Dragan');
  await expectToFit();
  await page.goto('/accounts/new');
  await expect(page.getByLabel('Specializations')).toBeVisible();
  await expectToFit();
});
