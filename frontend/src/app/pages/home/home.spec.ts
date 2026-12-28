import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideMockStore } from '@ngrx/store/testing';
import { provideTestTranslations } from '../../../testing/translations';
import { testUser } from '../../../testing/users';
import { LanguageService } from '../../core/language.service';
import { Home } from './home';

test('greets the user by name and shows the role', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideTestTranslations(),
      provideRouter([]),
      provideMockStore({ initialState: { session: { user: testUser, status: 'ready' } } }),
    ],
  });
  await TestBed.inject(LanguageService).use('sr');
  const fixture = TestBed.createComponent(Home);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;

  expect(element.querySelector('h1')?.textContent).toBe('Zdravo, Ana');
  expect(element.querySelector('p')?.textContent).toBe('Student');
  expect([...element.querySelectorAll('a')].map((link) => link.textContent?.trim())).toEqual([
    'Moje prijave',
    'Podešavanja',
  ]);
});
