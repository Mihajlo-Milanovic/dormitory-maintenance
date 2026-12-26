import { expect, test, type Page } from '@playwright/test';
import { createAccount, createRoom, type Room } from './support/data';
import { logIn } from './support/pages';

/** Opens a room through the list, as the dorm manager does. */
async function openRoom(page: Page, room: Room): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: 'Rooms' }).click();
  await page.getByRole('link', { name: room.number }).click();
  await expect(page.getByRole('heading', { name: `Room ${room.number}` })).toBeVisible();
}

test('the dorm manager moves a student', async ({ page }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  const oldRoom = await createRoom(2);
  const newRoom = await createRoom(1);
  await createAccount({ role: 'student', room: oldRoom });
  const student = await createAccount({ role: 'student', room: oldRoom });
  await logIn(page, manager.email);
  await expect(page).toHaveURL('/');

  const room = page.getByRole('dialog').getByRole('combobox', { name: 'Room' });
  await page.goto(`/accounts/${student.id}`);
  await page.getByRole('button', { name: 'Move' }).click();
  await room.fill(newRoom.number.slice(0, -1));
  await page.getByRole('option', { name: newRoom.number }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Move' }).click();
  await expect(page.getByRole('link', { name: newRoom.number })).toBeVisible();

  await openRoom(page, oldRoom);
  await expect(page.getByText('1/2 occupied')).toBeVisible();
  const former = page.locator('.history').getByRole('link');
  await expect(former).toHaveAttribute('href', `/accounts/${student.id}`);

  await openRoom(page, newRoom);
  await expect(page.getByText('1/1 occupied')).toBeVisible();
  const occupant = page.locator('.occupants').getByRole('link');
  await expect(occupant).toHaveAttribute('href', `/accounts/${student.id}`);

  // The student leaves, and the bed is free again. Coming back needs a room.
  await occupant.click();
  await page.getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deactivate' }).click();
  await page.getByRole('button', { name: 'Reactivate' }).click();
  await room.fill(newRoom.number); // typed completely, without choosing from the list
  await page.getByRole('dialog').getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByRole('link', { name: newRoom.number })).toBeVisible();
});

test('the dorm manager adds a room and takes it out of use', async ({ page }) => {
  const manager = await createAccount({ role: 'dorm_manager' });
  const taken = await createRoom(1);
  const number = `N${taken.number.slice(1)}`;
  await logIn(page, manager.email);
  await page.getByRole('navigation').getByRole('link', { name: 'Rooms' }).click();

  await page.getByRole('link', { name: 'New room' }).click();
  await page.getByLabel('Room number').fill(taken.number.toLowerCase());
  await page.getByLabel('Floor').fill('3');
  await page.getByLabel('Number of beds').fill('2');
  await page.getByRole('button', { name: 'Create room' }).click();
  await expect(page.getByText('Another room already has this number.')).toBeVisible();
  await page.getByLabel('Room number').fill(number);
  await page.getByRole('button', { name: 'Create room' }).click();
  await expect(page.getByRole('heading', { name: `Room ${number}` })).toBeVisible();
  await expect(page.getByText('0/2 occupied')).toBeVisible();

  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('The room is in use').uncheck();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Not in use')).toBeVisible();

  await page.getByRole('link', { name: 'All rooms' }).click();
  await page.getByLabel('Status').click();
  await page.getByRole('option', { name: 'In use', exact: true }).click();
  await expect(page.getByRole('link', { name: taken.number })).toBeVisible();
  await expect(page.getByRole('link', { name: number })).toBeHidden();
});
