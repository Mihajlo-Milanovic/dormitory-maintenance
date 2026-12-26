import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { provideTestTranslations } from '../../../testing/translations';
import { testUser } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';
import { Shell } from './shell';

test('shows the menu and logs out', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideRouter([]),
      provideMockStore({ initialState: { session: { user: testUser, status: 'ready' } } }),
    ],
  });
  await TestBed.inject(LanguageService).use('en');
  const dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');
  const fixture = TestBed.createComponent(Shell);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;

  const links = [...element.querySelectorAll('nav a')];
  expect(links.map((link) => link.textContent?.trim())).toEqual(['Home', 'Settings']);

  const button = element.querySelector('button');
  expect(button?.textContent).toContain('Log out');
  button?.click();
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(SessionActions.logOut());
});
