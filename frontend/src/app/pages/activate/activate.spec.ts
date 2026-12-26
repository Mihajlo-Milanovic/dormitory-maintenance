import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { TestPage } from '../../../testing/page';
import { Activate } from './activate';

const open = (fragment: string | null) =>
  TestPage.open(Activate, [{ provide: ActivatedRoute, useValue: { fragment: of(fragment) } }]);

async function send(password = 'my new password') {
  const page = await open('token=abc-_1');
  page.type('input', password);
  await page.click('Activate');
  return page;
}

test('sends the token, the password and the language shown on the page', async () => {
  const page = await open('token=abc-_1');
  await page.useLanguage('sr');
  page.type('input', 'my new password');
  await page.click('Aktiviraj');

  expect(await page.answer('/api/auth/activate', null, 204)).toEqual({
    token: 'abc-_1',
    password: 'my new password',
    preferredLocale: 'sr',
  });
  expect(page.text).toContain('Vaš nalog je aktiviran.');
  expect(page.text).toContain('Idi na prijavu');
});

test('does not send a password that is too short', async () => {
  const page = await send('short');

  expect(page.fieldErrors).toEqual(['The password must have at least 8 characters.']);
  page.http.expectNone('/api/auth/activate');
});

test('explains a link that is no longer valid and points to login', async () => {
  const page = await send();
  await page.answer('/api/auth/activate', { code: 'LINK_INVALID' }, 400);

  expect(page.text).toContain('This link has expired or has already been used.');
  expect(page.text).toContain('Go to login');
});

test('keeps the form after another error', async () => {
  const page = await send();
  await page.answer('/api/auth/activate', { code: 'INTERNAL_ERROR' }, 500);

  expect(page.text).toContain('Something went wrong on the server.');
  await page.click('Activate');
  await page.answer('/api/auth/activate', null, 204);
  expect(page.text).toContain('Your account is activated.');
});

test.each([null, '', 'other=1'])('an address with %j has no link', async (fragment) => {
  const page = await open(fragment);

  expect(page.text).toContain('This link has expired or has already been used.');
});
