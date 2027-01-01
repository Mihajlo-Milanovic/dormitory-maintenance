import { expect, test, type Page } from '@playwright/test';
import { createAccount, createReport } from './support/data';
import { logIn } from './support/pages';

const menu = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name, exact: true });

async function choose(page: Page, field: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('a student reports a problem, edits it and cancels it', async ({ page }) => {
  const student = await createAccount({ role: 'student' });
  await logIn(page, student.email);
  await menu(page, 'My reports').click();
  await expect(page.getByText('There are no reports.')).toBeVisible();

  await page.getByRole('link', { name: 'Report a problem' }).click();
  await page.getByLabel('Short title').fill('Broken window');
  await choose(page, 'Category', 'Other');
  await page.getByLabel('Location').fill('Room 204');
  await page.getByLabel('Description').fill('It does not close.\nIt is cold.');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('This field is required.')).toBeVisible();
  await choose(page, 'Severity', 'Low');
  await page.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByRole('heading', { name: 'Broken window' })).toBeVisible();
  await expect(page.getByText('Report created')).toBeVisible();
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('Location')).toHaveValue('Room 204');
  await choose(page, 'Severity', 'High');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Severity: Low → High')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel the report' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Comment').fill('I fixed it myself.');
  await dialog.getByRole('button', { name: 'Cancel the report' }).click();
  await expect(page.getByText('Report cancelled')).toBeVisible();
  await expect(page.getByText('I fixed it myself.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit' })).toBeHidden();

  // The forms were left out of the history of the browser.
  await page.goBack();
  await expect(page).not.toHaveURL(/edit/);
  await page.goBack();
  await expect(page).toHaveURL('/reports');
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
});

test('the supervisor changes the category, and the right janitor sees the report', async ({
  page,
  browser,
}) => {
  const student = await createAccount({ role: 'student' });
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const janitor = await createAccount({ role: 'janitor' }); // takes only plumbing
  const report = await createReport(student, { category: 'heating' });

  const reporter = await browser.newPage();
  await logIn(reporter, student.email);
  await expect(reporter).toHaveURL('/');
  await reporter.goto(`/reports/${report.id}`);
  await expect(reporter.getByText('Report created')).toBeVisible();

  const phone = await browser.newPage();
  await logIn(phone, janitor.email);
  await expect(phone).toHaveURL('/');
  await phone.goto(`/reports/${report.id}`);
  await expect(phone.getByText('you do not have access to it')).toBeVisible();

  await logIn(page, supervisor.email);
  await menu(page, 'All reports').click();
  await choose(page, 'Category', 'Heating');
  await expect(page).toHaveURL('/reports/all?category=heating');
  await page.getByRole('link', { name: report.title }).click();
  await page.getByRole('button', { name: 'Change category' }).click();
  const dialog = page.getByRole('dialog');
  await choose(page, 'Category', 'Plumbing');
  await dialog.getByLabel('Comment').fill('It is a pipe.');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Category: Heating → Plumbing')).toBeVisible();
  await expect(page.getByText('It is a pipe.')).toBeVisible();

  // The open report of the student changes by itself, and the bell leads to the reason.
  await expect(reporter.getByText('It is a pipe.')).toBeVisible();
  await reporter.getByRole('link', { name: 'Notifications, 1 unread' }).click();
  await reporter.getByRole('link', { name: 'was changed: Heating → Plumbing.' }).click();
  await expect(reporter.getByRole('heading', { name: report.title })).toBeVisible();
  await reporter.close();

  await menu(phone, 'Jobs').click();
  await phone.getByRole('tab', { name: 'Waiting' }).click();
  await phone.getByRole('link', { name: report.title }).click();
  await expect(phone.getByText('It is a pipe.')).toBeVisible();
  await phone.close();
});

test('another student cannot open a report', async ({ page }) => {
  const report = await createReport(await createAccount({ role: 'student' }));
  const other = await createAccount({ role: 'student' });
  await logIn(page, other.email);
  await expect(page).toHaveURL('/');

  await page.goto(`/reports/${report.id}`);
  await expect(page.getByText('you do not have access to it')).toBeVisible();
  await expect(page.getByText(report.title)).toBeHidden();

  await page.goto('/reports/all');
  await expect(page).toHaveURL('/');
});

test('a report cancelled in another window cannot be edited', async ({ page, context }) => {
  const student = await createAccount({ role: 'student' });
  const report = await createReport(student);
  await logIn(page, student.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/reports/${report.id}/edit`);
  await page.getByLabel('Short title').fill('New title');

  const second = await context.newPage();
  await second.goto(`/reports/${report.id}`);
  await second.getByRole('button', { name: 'Cancel the report' }).click();
  await second.getByRole('dialog').getByRole('button', { name: 'Cancel the report' }).click();
  await expect(second.getByText('Report cancelled')).toBeVisible();

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The report is no longer waiting')).toBeVisible();
  await expect(page.getByText('Report cancelled')).toBeVisible();
  await expect(page).toHaveURL(`/reports/${report.id}`);

  // The address of the form leads to the details too.
  await second.goto(`/reports/${report.id}/edit`);
  await expect(second).toHaveURL(`/reports/${report.id}`);
});
