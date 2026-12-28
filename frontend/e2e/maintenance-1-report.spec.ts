import { expect, test, type Browser, type Page } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { createAccount, query, type Account } from './support/data';
import { logIn } from './support/pages';

const notifications = (page: Page) => page.getByRole('link', { name: /^Notifications/ });

/** Waits for the message with which the server confirms the live connection. */
function liveConnection(page: Page): Promise<void> {
  return new Promise((resolve) => {
    page.on('websocket', (socket) => {
      socket.on('framereceived', ({ payload }) => {
        if (String(payload).startsWith('40')) {
          resolve();
        }
      });
    });
  });
}

/** A new student reports a problem with plumbing on another device. */
async function sendReport(browser: Browser, title: string): Promise<void> {
  const student = await createAccount({ role: 'student' });
  const other = await browser.newPage();
  await logIn(other, student.email);
  await expect(other).toHaveURL('/');
  const answer = await other.request.post('/api/reports', {
    headers: { Origin: new URL(other.url()).origin },
    data: { title, category: 'plumbing', severity: 'low', location: 'Hall', description: 'Water' },
  });
  expect(answer.status()).toBe(201);
  await other.close();
}

async function choose(page: Page, field: string, option: string): Promise<void> {
  await page.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

test('a student reports a repair, and the right people are notified live', async ({
  page,
  browser,
}) => {
  const student = await createAccount({ role: 'student' });
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  const plumber = await createAccount({ role: 'janitor', specializations: ['plumbing'] });
  const electrician = await createAccount({ role: 'janitor', specializations: ['electrical'] });
  const title = `Dripping sink ${randomBytes(4).toString('hex')}`;

  // Each on their own device, with the application open.
  const open = async (account: Account, address: string) => {
    const other = await browser.newPage();
    await logIn(other, account.email);
    await expect(other).toHaveURL('/');
    const connected = liveConnection(other);
    await other.goto(address);
    await connected;
    await expect(notifications(other)).toHaveAccessibleName('Notifications');
    return other;
  };
  const supervisorPage = await open(supervisor, '/reports/all');
  const plumberPage = await open(plumber, '/jobs');
  const electricianPage = await open(electrician, '/jobs');

  await logIn(page, student.email);
  await expect(page).toHaveURL('/');
  await page.goto('/reports/new');
  await page.getByLabel('Short title').fill(title);
  await choose(page, 'Category', 'Plumbing');
  await choose(page, 'Severity', 'High');
  await page.getByLabel('Location').fill('Room 204, bathroom');
  await page.getByLabel('Description').fill('It does not close.');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText('Waiting', { exact: true })).toBeVisible();

  // Nobody reloads their page. The open list also gets the new report.
  for (const other of [supervisorPage, plumberPage]) {
    await expect(notifications(other)).toHaveAccessibleName('Notifications, 1 unread');
    await expect(other.getByRole('link', { name: title })).toBeVisible();
  }

  await notifications(plumberPage).click();
  await plumberPage
    .getByRole('link', {
      name: `New report: “${title}”. Category: Plumbing. Severity: High.`,
    })
    .click();
  await expect(plumberPage.getByRole('heading', { name: title })).toBeVisible();
  await expect(notifications(plumberPage)).toHaveAccessibleName('Notifications');

  await notifications(supervisorPage).click();
  await supervisorPage.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(notifications(supervisorPage)).toHaveAccessibleName('Notifications');
  await expect(supervisorPage.getByRole('button', { name: 'Mark all as read' })).toBeHidden();
  await supervisorPage.reload();
  await expect(supervisorPage.getByRole('link', { name: title })).toBeVisible();
  await expect(notifications(supervisorPage)).toHaveAccessibleName('Notifications');

  // The report is not for the electrician and not a notification for its reporter.
  await expect(notifications(electricianPage)).toHaveAccessibleName('Notifications');
  await expect(notifications(page)).toHaveAccessibleName('Notifications');
  await page.goto('/reports');
  await expect(page.getByRole('link', { name: title })).toBeVisible();

  for (const other of [supervisorPage, plumberPage, electricianPage]) {
    await other.close();
  }
});

test('someone who was offline sees the notification later', async ({ page, browser, context }) => {
  const plumber = await createAccount({ role: 'janitor' });
  await logIn(page, plumber.email);
  await expect(page).toHaveURL('/');
  await page.goto('/jobs');
  await expect(notifications(page)).toHaveAccessibleName('Notifications');
  await context.setOffline(true);

  const title = `Report ${randomBytes(4).toString('hex')}`;
  await sendReport(browser, title);

  await context.setOffline(false);
  await expect(notifications(page)).toHaveAccessibleName('Notifications, 1 unread', {
    timeout: 20_000,
  });
  await expect(page.getByRole('link', { name: title })).toBeVisible();
});

test('a page whose session has ended goes to login by itself', async ({ page, browser }) => {
  const supervisor = await createAccount({ role: 'janitor_supervisor' });
  await logIn(page, supervisor.email);
  await expect(page).toHaveURL('/');
  const connected = liveConnection(page);
  await page.goto('/reports/all');
  await connected;

  // As after a deactivation. The next notification makes the server check the session.
  await query('DELETE FROM "Session" WHERE "userId" = $1', [supervisor.id]);
  await sendReport(browser, `Report ${randomBytes(4).toString('hex')}`);
  await expect(page).toHaveURL('/login');
});
