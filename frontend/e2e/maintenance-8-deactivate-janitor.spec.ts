import { expect, test } from '@playwright/test';
import { createAccount, createReport, removeSpecialization } from './support/data';
import { logIn, notifications, openAs } from './support/pages';

test('the jobs of a deactivated janitor are not lost', async ({ page, browser }) => {
  const category = 'furniture';
  await removeSpecialization(category);
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const student = await createAccount({ role: 'student' });
  const janitor = (lastName: string) =>
    createAccount({ role: 'janitor', specializations: [category], lastName });
  const leaving = await janitor('Leaving');
  const free = [await janitor('First'), await janitor('Second')];
  const busy = await janitor('Busy');
  await createReport(student, { category, janitor: busy, status: 'in_progress' });
  const reports = [
    await createReport(student, { category, janitor: leaving, status: 'in_progress' }),
    await createReport(student, { category, janitor: leaving, status: 'paused' }),
    await createReport(student, { category, janitor: leaving, status: 'paused' }),
  ];
  const phones = [];
  for (const { email } of free) {
    phones.push(await openAs(browser, email, '/jobs'));
  }

  await logIn(page, supervisor.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/accounts/${leaving.id}`);
  await expect(page.getByText('Unfinished jobs')).toBeVisible();
  await page.getByRole('button', { name: 'Deactivate' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('3 unfinished jobs will be given to free janitors.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Deactivate' }).click();
  await expect(page.getByText('Deactivated')).toBeVisible();

  for (const phone of phones) {
    await expect(notifications(phone)).toHaveAccessibleName('Notifications, 1 unread');
    await expect(phone.getByRole('listitem')).toHaveCount(1);
    await expect(phone.getByRole('listitem')).toContainText('Accepted');
    await phone.close();
  }

  // The youngest report had to wait.
  await expect(notifications(page)).toHaveAccessibleName('Notifications, 1 unread');
  await notifications(page).click();
  await page.getByText(`“${reports[2]?.title}” is waiting again`).click();
  await expect(page.locator('app-report-status').getByText('Waiting')).toBeVisible();
  await expect(page.getByText('The report is waiting for another janitor')).toBeVisible();
});
