import { expect, test } from '@playwright/test';

test('the application opens and the language can be changed', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dormitory' })).toBeVisible();

  await page.getByRole('radio', { name: 'Srpski' }).click();
  await expect(page.getByRole('heading', { name: 'Studentski dom' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'sr-Latn-RS');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Studentski dom' })).toBeVisible();
});

test('an unknown address shows a page with a link home', async ({ page }) => {
  await page.goto('/unknown');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page.getByRole('heading', { name: 'Dormitory' })).toBeVisible();
});

test('pages fit the width of the screen', async ({ page }) => {
  for (const address of ['/', '/unknown']) {
    await page.goto(address);
    await expect(page.getByRole('heading')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, address).toBe(0);
  }
});

test('the API has the same address as the pages', async ({ request }) => {
  const response = await request.get('/api/health');

  expect(await response.json()).toEqual({ status: 'ok' });
});
