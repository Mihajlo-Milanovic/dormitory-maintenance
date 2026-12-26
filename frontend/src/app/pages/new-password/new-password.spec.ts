import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { TestPage } from '../../../testing/page';
import { SessionActions } from '../../core/session/session.actions';
import { NewPassword } from './new-password';

const open = vi.fn();

async function send(password: string) {
  open.mockClear();
  const page = await TestPage.open(NewPassword, [
    { provide: ActivatedRoute, useValue: { fragment: of('token=abc') } },
    { provide: MatSnackBar, useValue: { open } },
  ]);
  page.type('input', password);
  await page.click('Save the password');
  return page;
}

test('ends the session in this browser and tells the user to log in', async () => {
  const page = await send('my new password');

  expect(await page.answer('/api/auth/password-reset/confirm', null, 204)).toEqual({
    token: 'abc',
    password: 'my new password',
  });
  expect(page.dispatch).toHaveBeenCalledExactlyOnceWith(SessionActions.ended());
  expect(open.mock.calls[0]?.[0]).toContain('Your password was changed.');
});

test('does not send a password that is too short', async () => {
  const page = await send('short');

  expect(page.fieldErrors).toEqual(['The password must have at least 8 characters.']);
  page.http.expectNone('/api/auth/password-reset/confirm');
});

test('offers a new link when this one is no longer valid', async () => {
  const page = await send('my new password');
  await page.answer('/api/auth/password-reset/confirm', { code: 'LINK_INVALID' }, 400);

  expect(page.text).toContain('This link has expired or has already been used.');
  expect(page.text).toContain('Request a new link');
  expect(page.dispatch).not.toHaveBeenCalled();
});
