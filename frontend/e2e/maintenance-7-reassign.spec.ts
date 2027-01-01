import { expect, test } from '@playwright/test';
import { createAccount, createReport, createSupplyRequest } from './support/data';
import { logIn, notifications, openAs } from './support/pages';

test('ordered supplies stay with the report when another janitor gets it', async ({
  page,
  browser,
}) => {
  const student = await createAccount({ role: 'student' });
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const ill = await createAccount({ role: 'janitor', lastName: `Ill${Date.now()}` });
  const healthy = await createAccount({ role: 'janitor', lastName: `Healthy${Date.now()}` });
  const report = await createReport(student, { janitor: ill, status: 'waiting_for_supplies' });
  await createSupplyRequest(report, ill, { expectedAt: '2030-02-01' });
  const phone = await openAs(browser, healthy.email, '/jobs');
  await expect(phone.getByText('You have no unfinished jobs.')).toBeVisible();

  await logIn(page, supervisor.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/reports/${report.id}`);
  await page.getByRole('button', { name: 'Give to another janitor' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Janitor').click();
  await page.getByRole('option', { name: new RegExp(healthy.lastName) }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('dl').getByText(`Test ${healthy.lastName}`)).toBeVisible();
  await expect(page.locator('app-report-status')).toContainText('Waiting for supplies');
  await expect(phone.getByRole('listitem')).toContainText(report.title);
  await expect(notifications(phone)).toHaveAccessibleName('Notifications, 1 unread');

  await page.goto('/supply-requests');
  const request = page.getByRole('article').filter({ hasText: report.title });
  await request.getByRole('button', { name: 'Mark as delivered' }).click();
  await dialog.getByRole('button', { name: 'Mark as delivered' }).click();
  await expect(request).toBeHidden();
  await expect(notifications(phone)).toHaveAccessibleName('Notifications, 2 unread');
  await phone.goto('/notifications');
  await phone.getByText(`Supplies for “${report.title}”: Delivered`).click();
  await expect(phone.getByRole('button', { name: 'Continue' })).toBeVisible();
  await phone.close();

  // Only the change of the janitor concerns the previous one, who can still read the report.
  const previous = await openAs(browser, ill.email, '/notifications');
  await expect(notifications(previous)).toHaveAccessibleName('Notifications, 1 unread');
  await previous.getByText(report.title).click();
  await expect(previous.getByRole('heading', { name: report.title })).toBeVisible();
  await expect(previous.getByRole('button', { name: 'Continue' })).toBeHidden();
  await previous.close();
});
