import { TestBed } from '@angular/core/testing';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { Home } from './home';

test('shows the name of the application in the selected language', async () => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  const language = TestBed.inject(LanguageService);
  await language.use('en');
  const fixture = TestBed.createComponent(Home);
  const title = () => (fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent;

  await fixture.whenStable();
  expect(title()).toBe('Dormitory');

  await language.use('sr');
  await fixture.whenStable();
  expect(title()).toBe('Studentski dom');
});
