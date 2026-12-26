import { TestBed } from '@angular/core/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { provideTestTranslations } from '../../../testing/translations';
import { LanguageService } from '../../core/language.service';
import { LanguageSwitch } from './language-switch';

test('changes the language', async () => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations(), provideMockStore()] });
  const language = TestBed.inject(LanguageService);
  await language.use('en');
  const fixture = TestBed.createComponent(LanguageSwitch);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const group = element.querySelector('mat-button-toggle-group');
  const buttons = [...element.querySelectorAll('button')];

  expect(buttons.map((button) => button.textContent?.trim())).toEqual(['English', 'Srpski']);
  expect(group?.getAttribute('aria-label')).toBe('Language');

  buttons[1]?.click();
  await fixture.whenStable();

  expect(language.current()).toBe('sr');
  expect(group?.getAttribute('aria-label')).toBe('Jezik');
});
