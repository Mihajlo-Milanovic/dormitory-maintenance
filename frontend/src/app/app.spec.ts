import { TestBed } from '@angular/core/testing';
import { MockStore } from '@ngrx/store/testing';
import { TestPage } from '../testing/page';
import { App } from './app';
import { SessionActions } from './core/session/session.actions';

test('offers to try again when the server does not answer at the start', async () => {
  const page = await TestPage.open(App);
  expect(page.text.trim()).toBe('');

  TestBed.inject(MockStore).setState({ session: { user: null, status: 'failed' } });
  await vi.waitFor(() => expect(page.text).toContain('Something went wrong. Please try again.'));

  await page.click('Try again');
  expect(page.dispatch).toHaveBeenCalledWith(SessionActions.load());
});
