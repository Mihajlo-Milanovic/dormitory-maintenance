import { TestPage } from '../../../testing/page';
import { testUser } from '../../../testing/users';
import { SessionActions } from '../../core/session/session.actions';
import { Login } from './login';

async function logIn(email = 'ana@dorm.test', password = 'password') {
  const page = await TestPage.open(Login);
  page.type('input[type=email]', email);
  page.type('input[type=password]', password);
  await page.click('Log in');
  return page;
}

test('shows the errors of the fields without asking the server', async () => {
  const page = await TestPage.open(Login);
  expect(page.fieldErrors).toEqual([]);

  page.type('input[type=email]', 'ana');
  await page.click('Log in');

  expect(page.fieldErrors).toEqual(['Enter a valid email address.', 'This field is required.']);
  page.http.expectNone('/api/auth/login');
});

test('saves the user after login', async () => {
  const page = await logIn();

  expect(await page.answer('/api/auth/login', testUser)).toEqual({
    email: 'ana@dorm.test',
    password: 'password',
  });
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(
    SessionActions.loggedIn({ user: testUser }),
  );
});

test.each([
  [{ code: 'INVALID_CREDENTIALS' }, 'The email or password is wrong.'],
  [{ code: 'ACCOUNT_DEACTIVATED' }, 'Your account is no longer valid.'],
  [{ code: 'TOO_MANY_ATTEMPTS', details: { retryAfterSeconds: 5 } }, 'Try again in 5 seconds.'],
])('explains $code and offers no link', async (body, text) => {
  const page = await logIn();
  await page.answer('/api/auth/login', body, 400);

  expect(page.text).toContain(text);
  expect(page.text).not.toContain('Send a new activation link');
  expect(page.dispatch).not.toHaveBeenCalled();
});

test('offers a new link for an account that is not activated', async () => {
  const page = await logIn('new@dorm.test');
  await page.answer('/api/auth/login', { code: 'ACCOUNT_NOT_ACTIVATED' }, 403);
  expect(page.text).toContain('Your account is not activated.');

  await page.click('Send a new activation link');
  expect(await page.answer('/api/auth/activation-link', null, 204)).toEqual({
    email: 'new@dorm.test',
  });

  expect(page.text).toContain('a new link is on its way to new@dorm.test');
  expect(page.text).not.toContain('Send a new activation link');
});
