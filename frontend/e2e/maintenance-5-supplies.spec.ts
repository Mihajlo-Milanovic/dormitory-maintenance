import { expect, test } from '@playwright/test';
import { createAccount, createReport } from './support/data';
import { confirm, logIn, notifications, openAs } from './support/pages';

test('a janitor works on another job until the supplies arrive', async ({ page, browser }) => {
  const student = await createAccount({ role: 'student' });
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const janitor = await createAccount({ role: 'janitor' });
  const first = await createReport(student, { janitor, status: 'in_progress' });
  const second = await createReport(student);
  const office = await openAs(browser, supervisor.email, '/supply-requests');
  const request = office.getByRole('article').filter({ hasText: first.title });

  await logIn(page, janitor.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/reports/${first.id}`);
  const status = page.locator('app-report-status');
  await page.getByRole('link', { name: 'Request supplies' }).click();
  await page.getByLabel('Name').fill('Pipe');
  await page.getByLabel('Quantity').fill('1.5');
  await page.getByLabel('Unit').fill('m');
  await page.getByRole('button', { name: 'Add an item' }).click();
  await page.getByLabel('Name').last().fill('Washer');
  await page.getByLabel('Quantity').last().fill('2');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page).toHaveURL(`/reports/${first.id}`);
  await expect(status).toContainText('Waiting for supplies');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeHidden();

  await page.getByRole('button', { name: 'Enter the estimated time' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Number').fill('2');
  await dialog.getByLabel('Comment').fill('The old pipe is cracked.');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The old pipe is cracked.')).toBeVisible();

  await page.goto(`/reports/${second.id}`);
  await confirm(page, 'Accept');
  await confirm(page, 'Start');
  await expect(status).toContainText('Repair in progress');

  // The supervisor has not reloaded the page.
  await expect(request).toContainText('Pipe: 1.5 m');
  await request.getByRole('button', { name: 'Order' }).click();
  const order = office.getByRole('dialog');
  await order.getByLabel('Expected date').fill('2030-02-01');
  await order.getByRole('button', { name: 'Order' }).click();
  await expect(request).toContainText('Expected on 1 Feb 2030');
  await expect(notifications(page)).toHaveAccessibleName('Notifications, 1 unread');
  await request.getByRole('button', { name: 'Mark as delivered' }).click();
  await order.getByRole('button', { name: 'Mark as delivered' }).click();
  await expect(request).toBeHidden();
  await expect(notifications(page)).toHaveAccessibleName('Notifications, 2 unread');
  await office.close();

  await page.goto('/notifications');
  await expect(page.getByText(`Supplies for “${first.title}”: Ordered`)).toBeVisible();
  await expect(page.getByText('1 Feb 2030')).toBeVisible();
  await page.getByText(`Supplies for “${first.title}”: Delivered`).click();
  await confirm(page, 'Continue');
  await expect(status).toContainText('Repair in progress');
  await page.goto(`/reports/${second.id}`);
  await expect(status).toContainText('Paused');

  const reporter = await openAs(browser, student.email, `/reports/${first.id}`);
  await expect(reporter.getByText('Pipe: 1.5 m')).toBeVisible();
  await expect(reporter.getByText('Expected on 1 Feb 2030')).toBeVisible();
  await expect(reporter.getByText('The old pipe is cracked.')).toBeVisible();
  await reporter.close();
});
