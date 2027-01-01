import { expect, type Browser, type Page } from '@playwright/test';
import { PASSWORD } from './data';

/** Fills in the login page and sends it, in English. */
export async function logIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

/** The bell in the header. Its name has the number of unread ones. */
export const notifications = (page: Page) => page.getByRole('link', { name: /^Notifications/ });

/** Waits for the message with which the server confirms the live connection. */
export function liveConnection(page: Page): Promise<void> {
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

/** Logs in on another device and opens an address, with a live connection. */
export async function openAs(browser: Browser, email: string, address: string): Promise<Page> {
  const page = await browser.newPage();
  await logIn(page, email);
  await expect(page).toHaveURL('/');
  const connected = liveConnection(page);
  await page.goto(address);
  await connected;
  return page;
}

/** Presses a button of the page and then the one with the same name in its dialog. */
export async function confirm(page: Page, button: string, comment?: string): Promise<void> {
  await page.getByRole('button', { name: button, exact: true }).click();
  const dialog = page.getByRole('dialog');
  if (comment) {
    await dialog.getByLabel('Comment').fill(comment);
  }
  await dialog.getByRole('button', { name: button, exact: true }).click();
  await expect(dialog).toBeHidden();
}
