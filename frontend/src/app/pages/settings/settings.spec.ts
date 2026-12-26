import { TestPage } from '../../../testing/page';
import { testUser } from '../../../testing/users';
import { SessionActions } from '../../core/session/session.actions';
import { Settings } from './settings';

const URL = '/api/me/email-change';
const open = () => TestPage.open(Settings, [], testUser);

async function send(newEmail = 'new@dorm.test') {
  const page = await open();
  page.type('input', newEmail);
  await page.click('Send the link');
  return page;
}

test('shows the current email and saves the language on the account', async () => {
  const page = await open();
  expect(page.text).toContain('You log in with ana@dorm.test.');

  await page.click('Srpski');
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    SessionActions.changeLanguage({ locale: 'sr' }),
  );
});

test('explains what happens after the link is sent', async () => {
  const page = await send();

  expect(await page.answer(URL, { emailSent: true })).toEqual({ newEmail: 'new@dorm.test' });
  expect(page.text).toContain('We sent a link to new@dorm.test.');
});

test('says when the link could not be sent', async () => {
  const page = await send();
  await page.answer(URL, { emailSent: false });

  expect(page.text).toContain('The link could not be sent to new@dorm.test.');
  expect(page.text).not.toContain('We sent a link');
});

test('explains that the address is already used', async () => {
  const page = await send();
  await page.answer(URL, { code: 'EMAIL_IN_USE' }, 409);

  expect(page.text).toContain('Another account already uses this email address.');
});

test('does not send an address that is not valid', async () => {
  const page = await send('new');

  expect(page.fieldErrors).toEqual(['Enter a valid email address.']);
  page.http.expectNone(URL);
});
