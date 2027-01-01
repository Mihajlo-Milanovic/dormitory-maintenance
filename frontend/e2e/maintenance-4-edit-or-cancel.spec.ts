import { expect, test } from '@playwright/test';
import { createAccount, createReport } from './support/data';
import { confirm, logIn, openAs } from './support/pages';

test('a report can be cancelled and edited only until a janitor has it', async ({
  page,
  browser,
}) => {
  const student = await createAccount({ role: 'student' });
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const janitor = await createAccount({ role: 'janitor' });
  const first = await createReport(student);
  const second = await createReport(student);

  await logIn(page, student.email);
  await expect(page).toHaveURL('/');
  await page.goto(`/reports/${first.id}`);
  await confirm(page, 'Cancel the report', 'It works again.');
  await expect(page.getByText('Report cancelled')).toBeVisible();

  const office = await openAs(browser, supervisor.email, `/reports/${first.id}`);
  await expect(office.getByText('It works again.')).toBeVisible();
  await office.close();

  // The janitor accepts the second one while the student is editing it.
  await page.goto(`/reports/${second.id}/edit`);
  await page.getByLabel('Short title').fill('New title');
  const phone = await openAs(browser, janitor.email, `/reports/${second.id}`);
  await confirm(phone, 'Accept');
  await expect(phone.getByText('Job accepted')).toBeVisible();

  // What was typed is still there, although a notification has arrived.
  await expect(page.getByRole('link', { name: /1 unread/ })).toBeVisible();
  await expect(page.getByLabel('Short title')).toHaveValue('New title');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The report is no longer waiting')).toBeVisible();
  await expect(page).toHaveURL(`/reports/${second.id}`);
  await expect(page.getByRole('heading', { name: second.title })).toBeVisible();
  await expect(page.getByText('Job accepted')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel the report' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Edit' })).toBeHidden();

  await phone.reload();
  await expect(phone.getByRole('heading', { name: second.title })).toBeVisible();
  await phone.close();
});
