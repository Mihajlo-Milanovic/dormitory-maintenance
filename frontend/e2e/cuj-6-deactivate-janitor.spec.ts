import { expect, test } from '@playwright/test';
import { createAccount } from './support/data';
import { logIn } from './support/pages';

test('the janitor supervisor deactivates a janitor', async ({ page, browser }) => {
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const janitor = await createAccount({ role: 'janitor' });

  const phone = await browser.newPage();
  await logIn(phone, janitor.email);
  await expect(phone).toHaveURL('/');

  await logIn(page, supervisor.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Accounts' }).click();
  await page.getByLabel('Search by name or email').fill(janitor.email);
  await expect(page.getByText('1–1 of 1')).toBeVisible();
  await page.getByRole('link', { name: 'Test Testić' }).click();
  await expect(page.getByText('Plumbing')).toBeVisible();

  // Nothing happens without confirmation.
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await phone.reload();
  await expect(phone).toHaveURL('/');

  await page.getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
  await expect(page.getByText('Deactivated')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reactivate' })).toBeVisible();

  // The next request of the janitor is refused.
  await phone.getByRole('navigation').getByRole('link', { name: 'Settings' }).click();
  await phone.getByRole('radio', { name: 'Srpski' }).click();
  await expect(phone).toHaveURL('/login');
  await phone.getByRole('radio', { name: 'English' }).click();
  await logIn(phone, janitor.email);
  await expect(phone.getByText('Your account is no longer valid.')).toBeVisible();
  await expect(phone.getByRole('button', { name: 'Send a new activation link' })).toBeHidden();
  await phone.close();
});
