import { expect, test, type Page } from '@playwright/test';
import { createAccount, createReport, type Report } from './support/data';
import { confirm, openAs } from './support/pages';

const accepted = (page: Page) => page.getByText('Job accepted');
const taken = (page: Page) => page.getByText('Another janitor has already taken this report.');

async function expectToBeTaken(page: Page, report: Report): Promise<void> {
  await expect(taken(page)).toBeVisible();
  await expect(page).toHaveURL('/jobs?view=waiting');
  await expect(page.getByRole('heading', { name: 'Jobs' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toBeHidden();
  await expect(page.getByRole('link', { name: report.title })).toBeHidden();
}

test('several janitors accept the same report, and one of them gets it', async ({ browser }) => {
  const report = await createReport(await createAccount({ role: 'student' }));
  const open = async () => {
    const janitor = await createAccount({ role: 'janitor' });
    const page = await openAs(browser, janitor.email, '/jobs?view=waiting');
    await page.getByRole('link', { name: report.title }).click();
    await expect(page.getByRole('button', { name: 'Accept' })).toBeVisible();
    return page;
  };
  const first = await open();
  const second = await open();
  const late = await open();

  // At the same moment.
  for (const page of [first, second]) {
    await page.getByRole('button', { name: 'Accept' }).click();
  }
  await Promise.all(
    [first, second].map((page) =>
      page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click(),
    ),
  );
  await expect(accepted(first).or(taken(first))).toBeVisible();
  const [winner, loser] = (await accepted(first).isVisible()) ? [first, second] : [second, first];
  await expect(accepted(winner)).toBeVisible();
  await expectToBeTaken(loser, report);

  // Later, from a page that still shows the old state.
  await confirm(late, 'Accept');
  await expectToBeTaken(late, report);

  for (const page of [first, second, late]) {
    await page.close();
  }
});
