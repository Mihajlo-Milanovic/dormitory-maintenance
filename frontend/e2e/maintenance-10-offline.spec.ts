import { expect, test } from '@playwright/test';
import { createAccount, createReport } from './support/data';
import { confirm, logIn, notifications, openAs } from './support/pages';

test('a user sees after login what happened while they were away', async ({ page, browser }) => {
  const student = await createAccount({ role: 'student' });
  const janitor = await createAccount({ role: 'janitor' });
  const report = await createReport(student);

  const phone = await openAs(browser, janitor.email, `/reports/${report.id}`);
  for (const [button, result] of [
    ['Accept', 'Job accepted'],
    ['Start', 'Repair started'],
    ['Finish', 'Repair finished'],
  ] as const) {
    await confirm(phone, button);
    await expect(phone.getByText(result)).toBeVisible();
  }
  await phone.close();

  await logIn(page, student.email);
  await expect(notifications(page)).toHaveAccessibleName('Notifications, 3 unread');
  await notifications(page).click();
  const about = (status: string) =>
    page.getByRole('link', { name: `Your report “${report.title}” has a new status: ${status}.` });
  await expect(about('Accepted')).toBeVisible();
  await expect(about('Repair in progress')).toBeVisible();
  await about('Finished').click();

  await expect(page.getByRole('heading', { name: report.title })).toBeVisible();
  await expect(page.getByText('Repair finished')).toBeVisible();
  await expect(notifications(page)).toHaveAccessibleName('Notifications, 2 unread');

  await notifications(page).click();
  await page.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(notifications(page)).toHaveAccessibleName('Notifications');
  await page.reload();
  await expect(about('Accepted')).toBeVisible();
  await expect(notifications(page)).toHaveAccessibleName('Notifications');
});
