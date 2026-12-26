import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { TestPage } from '../../../testing/page';
import { SessionActions } from '../../core/session/session.actions';
import { ConfirmEmail } from './confirm-email';

const URL = '/api/auth/email-change/confirm';
const open = vi.fn();

async function send(password = 'x') {
  open.mockClear();
  const page = await TestPage.open(ConfirmEmail, [
    { provide: ActivatedRoute, useValue: { fragment: of('token=abc') } },
    { provide: MatSnackBar, useValue: { open } },
  ]);
  page.type('input', password);
  await page.click('Confirm');
  return page;
}

test('ends the session in this browser and tells the user to log in', async () => {
  const page = await send();

  expect(await page.answer(URL, null, 204)).toEqual({ token: 'abc', password: 'x' });
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(SessionActions.ended());
  expect(open.mock.calls[0]?.[0]).toContain('Your email address was changed.');
});

test('a wrong password can be corrected', async () => {
  const page = await send();
  await page.answer(URL, { code: 'INVALID_CREDENTIALS' }, 401);

  expect(page.text).toContain('The password is wrong.');
  expect(page.dispatch).not.toHaveBeenCalled();
  await page.click('Confirm');
  await page.answer(URL, null, 204);
});

test.each([
  ['LINK_INVALID', 'You can request a new link in the settings.'],
  ['EMAIL_IN_USE', 'Another account already uses this email address.'],
])('explains %s', async (code, text) => {
  const page = await send();
  await page.answer(URL, { code }, 400);

  expect(page.text).toContain(text);
});
