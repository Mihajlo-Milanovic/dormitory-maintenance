import { expect, test } from '@playwright/test';
import { createAccount, query } from './support/data';
import { logIn } from './support/pages';

test('a dorm manager cannot manage a janitor', async ({ page, baseURL }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  const janitor = await createAccount({ role: 'janitor' });
  await logIn(page, manager.email);
  await expect(page).toHaveURL('/');

  // The interface does not offer it.
  await page.goto(`/accounts?search=${janitor.email}`);
  await expect(page.getByText('No accounts were found.')).toBeVisible();
  await page.goto(`/accounts/${janitor.id}`);
  await expect(page.getByText('you do not have access to it')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Deactivate' })).toBeHidden();

  // The server refuses it too.
  const response = await page.request.post(`/api/accounts/${janitor.id}/deactivate`, {
    headers: { Origin: baseURL ?? '' },
    data: {},
  });
  expect(response.status()).toBe(404);
  expect(await response.json()).toEqual({ code: 'NOT_FOUND' });
  expect(await query('SELECT "deactivatedAt" FROM "User" WHERE id = $1', [janitor.id])).toEqual([
    { deactivatedAt: null },
  ]);
});

test('roles that manage nobody are sent home', async ({ page }) => {
  const porter = await createAccount({ role: 'porter' });
  await logIn(page, porter.email);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Accounts' })).toBeHidden();

  await page.goto('/accounts');
  await expect(page).toHaveURL('/');
});
