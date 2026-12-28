import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { provideTestTranslations } from '../../../testing/translations';
import { testDormManager, testJanitor, testManager, testUser } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { SessionActions } from '../../core/session/session.actions';
import { Shell } from './shell';

test.each([
  [testUser, ['Home', 'My reports', 'Settings']],
  [testManager, ['Home', 'My reports', 'All reports', 'Accounts', 'Settings']],
  [testJanitor, ['Home', 'My reports', 'Jobs', 'Settings']],
  [testDormManager, ['Home', 'My reports', 'Accounts', 'Rooms', 'Settings']],
])('shows the menu of the role and logs out', async (user, menu) => {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideRouter([]),
      provideMockStore({ initialState: { session: { user, status: 'ready' } } }),
    ],
  });
  await TestBed.inject(LanguageService).use('en');
  const dispatch = vi.spyOn(TestBed.inject(MockStore), 'dispatch');
  const fixture = TestBed.createComponent(Shell);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;

  const links = [...element.querySelectorAll('nav a')];
  expect(links.map((link) => link.textContent?.trim())).toEqual(menu);

  const button = element.querySelector('button');
  expect(button?.textContent).toContain('Log out');
  button?.click();
  expect(dispatch).toHaveBeenCalledExactlyOnceWith(SessionActions.logOut());
});
