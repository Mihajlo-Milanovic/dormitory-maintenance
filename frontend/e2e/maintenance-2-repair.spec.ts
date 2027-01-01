import { expect, test } from '@playwright/test';
import { createAccount, createReport } from './support/data';
import { confirm, logIn, notifications, openAs } from './support/pages';

test('a janitor does a repair, and the reporter follows it live', async ({ page, browser }) => {
  const student = await createAccount({ role: 'student' });
  const janitor = await createAccount({ role: 'janitor', lastName: 'Domarić' });
  const report = await createReport(student);
  const reporter = await openAs(browser, student.email, `/reports/${report.id}`);
  const status = (name: string) => reporter.locator('app-report-status').getByText(name);
  await expect(status('Waiting')).toBeVisible();

  await logIn(page, janitor.email);
  await expect(page).toHaveURL('/');
  await page.goto('/jobs');
  await expect(page.getByText('You have no unfinished jobs.')).toBeVisible();
  await page.getByRole('tab', { name: 'Waiting' }).click();
  await page.getByRole('link', { name: report.title }).click();
  await confirm(page, 'Accept');
  await expect(page.getByText('Job accepted')).toBeVisible();
  await expect(status('Accepted')).toBeVisible();
  await expect(notifications(reporter)).toHaveAccessibleName('Notifications, 1 unread');

  await page.getByRole('button', { name: 'Enter the estimated time' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Number').fill('2');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Estimated time changed')).toBeVisible();

  await confirm(page, 'Start');
  await expect(status('Repair in progress')).toBeVisible();
  await expect(notifications(reporter)).toHaveAccessibleName('Notifications, 2 unread');
  await confirm(page, 'Finish', 'A new washer.');
  await expect(page.getByText('Repair finished')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Finish' })).toBeHidden();

  // The reporter has not reloaded the page.
  await expect(status('Finished')).toBeVisible();
  await expect(notifications(reporter)).toHaveAccessibleName('Notifications, 3 unread');
  await expect(reporter.locator('dl').getByText('Test Domarić')).toBeVisible();
  await expect(reporter.locator('dl').getByText('2 hours')).toBeVisible();
  const steps = reporter.getByRole('listitem');
  await expect(steps).toHaveCount(5);
  for (const [index, text] of [
    'Report created',
    'Job accepted',
    'Estimated time changed',
    'Repair started',
    'Repair finished',
  ].entries()) {
    await expect(steps.nth(index)).toContainText(text);
    await expect(steps.nth(index).getByRole('time')).toBeVisible();
  }
  await expect(steps.last()).toContainText('A new washer.');
  await reporter.close();

  await page.goto('/jobs?view=earlier');
  await expect(page.getByRole('link', { name: report.title })).toBeVisible();
});

test('a janitor switches between two jobs', async ({ page }) => {
  const student = await createAccount({ role: 'student' });
  const janitor = await createAccount({ role: 'janitor' });
  const active = await createReport(student, { janitor, status: 'in_progress' });
  const paused = await createReport(student, { janitor, status: 'paused' });
  const waiting = await createReport(student);
  await logIn(page, janitor.email);
  await expect(page).toHaveURL('/');

  await page.goto('/jobs');
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('listitem').first()).toContainText(active.title);
  await page.getByRole('link', { name: paused.title }).click();
  await confirm(page, 'Continue');
  await expect(page.getByText('Repair continued')).toBeVisible();

  await page.getByRole('link', { name: 'Current jobs' }).click();
  await expect(page.getByRole('listitem').first()).toContainText(paused.title);
  await page.getByRole('link', { name: active.title }).click();
  await expect(
    page.getByText('Paused because the janitor is working on another repair.'),
  ).toBeVisible();

  // Another report has to wait until the active job is finished.
  await page.goto(`/reports/${waiting.id}`);
  await confirm(page, 'Accept');
  await expect(page.getByText('You already have an active job.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept' })).toBeEnabled();
});
