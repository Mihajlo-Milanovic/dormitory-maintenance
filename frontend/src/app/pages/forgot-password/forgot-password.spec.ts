import { TestPage } from '../../../testing/page';
import { ForgotPassword } from './forgot-password';

async function send(email: string) {
  const page = await TestPage.open(ForgotPassword);
  page.type('input', email);
  await page.click('Send the link');
  return page;
}

test('says the same whether or not the account exists', async () => {
  const page = await send('ana@dorm.test');

  expect(await page.answer('/api/auth/password-reset/request', null, 204)).toEqual({
    email: 'ana@dorm.test',
  });
  expect(page.text).toContain('If there is an activated account for ana@dorm.test');
  expect(page.text).not.toContain('Send the link');
});

test('does not send an email that is not valid', async () => {
  const page = await send('ana');

  expect(page.fieldErrors).toEqual(['Enter a valid email address.']);
  page.http.expectNone('/api/auth/password-reset/request');
});

test('explains that there were too many requests', async () => {
  const page = await send('ana@dorm.test');
  const body = { code: 'TOO_MANY_ATTEMPTS', details: { retryAfterSeconds: 300 } };
  await page.answer('/api/auth/password-reset/request', body, 429);

  expect(page.text).toContain('Try again in 300 seconds.');
  expect(page.text).toContain('Send the link');
});
