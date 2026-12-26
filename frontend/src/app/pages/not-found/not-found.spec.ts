import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { NotFound } from './not-found';

test('links to the home page', async () => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations(), provideRouter([])] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(NotFound);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;

  expect(element.querySelector('h1')?.textContent).toBe('Page not found');
  expect(element.querySelector('a')?.getAttribute('href')).toBe('/');
});
