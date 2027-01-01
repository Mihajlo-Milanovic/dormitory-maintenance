import { expect, test, type Page } from '@playwright/test';
import { createAccount, createReport, createSupplyRequest } from './support/data';
import { logIn } from './support/pages';

async function expectToFit(page: Page): Promise<void> {
  // Hidden from screen readers while a dialog is open
  await expect(page.getByRole('heading', { level: 1, includeHidden: true })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, page.url()).toBe(0);
}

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

test('pages of the dorm manager fit the width of the screen', async ({ page }) => {
  await logIn(page, 'dorm-manager@dorm.test');
  await expect(page).toHaveURL('/');

  await page.goto('/rooms');
  await expect(page.getByRole('link', { name: '204', exact: true })).toBeVisible();
  await expectToFit(page);
  await page.getByRole('link', { name: '204', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Sara Studentić' })).toBeVisible();
  await expectToFit(page);
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('Room number')).toHaveValue('204');
  await expectToFit(page);

  await page.goto('/accounts/new');
  await expect(page.getByRole('combobox', { name: 'Room' })).toBeVisible();
  await expectToFit(page);
  await page.goto('/accounts/import');
  await page.locator('input[type=file]').setInputFiles({
    name: `${'long-name-'.repeat(8)}.csv`,
    mimeType: 'text/csv',
    buffer: Buffer.from('firstName,lastName,email,roomNumber\nAna,Ilić,wrong,NONE'),
  });
  await expectToFit(page);
  await page.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByText('This room does not exist.')).toBeVisible();
  await expectToFit(page);
  await page.goto('/accounts?search=student@');
  await page.getByRole('link', { name: 'Sara Studentić' }).click();
  await page.getByRole('button', { name: 'Move' }).click();
  await expect(page.getByRole('combobox', { name: 'Room' })).toBeVisible();
  await expectToFit(page);
});

test('pages of reports fit the width of the screen', async ({ page }) => {
  await logIn(page, 'student@dorm.test');
  await expect(page).toHaveURL('/');
  await page.goto('/reports/new');
  await expect(page.getByLabel('Short title')).toBeVisible();
  await expectToFit(page);
  await page.goto('/reports');
  await page.getByRole('link', { name: 'Leaking tap' }).click();
  await expect(page.getByText('Report created')).toBeVisible();
  await expectToFit(page);
  await page.getByRole('button', { name: 'Cancel the report' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectToFit(page);
  await page.getByRole('button', { name: 'Keep the report' }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('Short title')).toHaveValue('Leaking tap');
  await expectToFit(page);
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  await logIn(page, 'janitor@dorm.test');
  await expect(page).toHaveURL('/');
  await page.goto('/jobs?view=waiting');
  await expect(page.getByRole('link', { name: 'Leaking tap' })).toBeVisible();
  await expectToFit(page);
  await page.goto('/jobs');
  await expect(page.getByRole('link', { name: 'Clogged drain' })).toBeVisible();
  await expectToFit(page);
  await page.getByRole('link', { name: 'Cold radiators' }).click();
  await expect(page.getByText('3 hours').first()).toBeVisible();
  await expectToFit(page);
  await page.getByRole('button', { name: 'Enter the estimated time' }).click();
  await expect(page.getByLabel('Number')).toHaveValue('3');
  await expectToFit(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('link', { name: 'Request supplies' }).click();
  await page.getByRole('button', { name: 'Add an item' }).click();
  await expect(page.getByLabel('Name')).toHaveCount(2);
  await expectToFit(page);
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  await logIn(page, 'janitor-supervisor@dorm.test');
  await expect(page).toHaveURL('/');
  await page.goto('/reports/all');
  await expect(page.getByRole('link', { name: 'No light in the hall' })).toBeVisible();
  await expectToFit(page);
  await page.goto('/notifications');
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expectToFit(page);

  const janitor = await createAccount({ role: 'janitor' });
  const report = await createReport(janitor, { janitor, status: 'waiting_for_supplies' });
  const long = 'x'.repeat(100);
  await createSupplyRequest(report, janitor, { item: long, note: long, expectedAt: '2030-02-01' });
  await page.goto('/supply-requests');
  const request = page.getByRole('article').filter({ hasText: report.title });
  await expect(request.getByText('Expected on 1 Feb 2030')).toBeVisible();
  await expectToFit(page);
  await request.getByRole('button', { name: 'Change the date' }).click();
  await expect(page.getByLabel('Expected date')).toHaveValue('2030-02-01');
  await expectToFit(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await request.getByRole('link', { name: report.title }).click();
  await expect(page.getByRole('heading', { name: 'Supplies' })).toBeVisible();
  await expectToFit(page);
});

test('pages fit the width of the screen', async ({ page }) => {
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
    await expectToFit(page);
  }
  await logIn(page, 'janitor-supervisor@dorm.test');
  await expect(page).toHaveURL('/');
  await expectToFit(page);
  await page.goto('/settings');
  await expect(page.getByLabel('New email address')).toBeVisible();
  await expectToFit(page);

  // The header is wider in Serbian.
  await page.getByRole('radio', { name: 'Srpski' }).click();
  await expect(page.getByRole('button', { name: 'Odjavi se' })).toBeInViewport({ ratio: 1 });
  await expectToFit(page);
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();

  await page.goto('/accounts');
  await expect(page.getByText('dragan', { exact: false }).first()).toBeVisible();
  await expectToFit(page);
  await page.getByRole('link', { name: 'Dragan Domarić' }).click();
  await expect(page.getByRole('heading', { name: 'Dragan Domarić' })).toBeVisible();
  await expectToFit(page);
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('First name')).toHaveValue('Dragan');
  await expectToFit(page);
  await page.goto('/accounts/new');
  await expect(page.getByLabel('Specializations')).toBeVisible();
  await expectToFit(page);
});
