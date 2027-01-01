import { expect, test } from '@playwright/test';
import { createAccount, createReport } from './support/data';
import { logIn, notifications, openAs } from './support/pages';

test('the supervisor assigns an urgent job to a busy janitor', async ({ page, browser }) => {
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const student = await createAccount({ role: 'student' });
  const porter = await createAccount({ role: 'porter' });
  const category = 'electrical';
  const janitor = await createAccount({
    role: 'janitor',
    specializations: [category],
    lastName: `Busy${Date.now()}`,
  });
  const earlier = await createReport(student, { category, janitor, status: 'in_progress' });
  const urgent = await createReport(porter, { category });
  const phone = await openAs(browser, janitor.email, '/jobs');
  await expect(phone.getByRole('listitem')).toHaveCount(1);

  await logIn(page, supervisor.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/reports/${urgent.id}`);
  await page.getByRole('button', { name: 'Change severity' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Severity').click();
  await page.getByRole('option', { name: 'Critical' }).click();
  await dialog.getByLabel('Comment').fill('Sparks from the socket.');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Severity changed')).toBeVisible();

  await page.getByRole('button', { name: 'Assign a janitor' }).click();
  await dialog.getByLabel('Janitor').click();
  await page
    .getByRole('option', { name: new RegExp(`${janitor.lastName} .1 unfinished job`) })
    .click();
  await expect(dialog.getByText('is working on another repair. It will be paused.')).toBeVisible();
  await dialog.getByLabel('Comment').fill('Please come now.');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`Job assigned to Test ${janitor.lastName}`)).toBeVisible();
  await expect(page.getByText('Please come now.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Give to another janitor' })).toBeVisible();

  // The janitor has not reloaded the page.
  await expect(notifications(phone)).toHaveAccessibleName('Notifications, 1 unread');
  await expect(phone.getByRole('listitem')).toHaveCount(2);
  await expect(phone.getByRole('listitem').first()).toContainText(urgent.title);
  await phone.close();

  // Both reporters are told, and the comment is only on the urgent report.
  const first = await openAs(browser, student.email, '/notifications');
  await first.getByText(`“${earlier.title}” has a new status: Paused.`).click();
  await expect(
    first.getByText('Paused because the janitor was assigned to an urgent repair.'),
  ).toBeVisible();
  await expect(first.getByText('Please come now.')).toBeHidden();
  await first.close();
  const second = await openAs(browser, porter.email, '/notifications');
  await expect(second.getByText(`“${urgent.title}” has a new status: Accepted.`)).toBeVisible();
  await second.close();
});
