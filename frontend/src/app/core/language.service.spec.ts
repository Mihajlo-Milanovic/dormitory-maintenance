import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { provideTestTranslations } from '../../testing/translations';
import { LanguageService } from './language.service';

function setup(): LanguageService {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  return TestBed.inject(LanguageService);
}

beforeEach(() => localStorage.clear());

test('starts in English', async () => {
  const language = setup();
  await language.start();

  expect(language.current()).toBe('en');
  expect(document.documentElement.lang).toBe('en-GB');
});

test('remembers the selected language on the device', async () => {
  await setup().use('sr');
  TestBed.resetTestingModule();

  const language = setup();
  await language.start();

  expect(language.current()).toBe('sr');
  expect(document.documentElement.lang).toBe('sr-Latn-RS');
});

test('ignores a remembered language that does not exist', async () => {
  localStorage.setItem('language', 'de');

  const language = setup();
  await language.start();

  expect(language.current()).toBe('en');
});

test('uses the three plural forms of Serbian', async () => {
  await setup().use('sr');
  const text = (retryAfterSeconds: number) =>
    TestBed.inject(TranslocoService).translate('errors.TOO_MANY_ATTEMPTS', { retryAfterSeconds });

  expect(text(1)).toContain('1 sekundu.');
  expect(text(2)).toContain('2 sekunde.');
  expect(text(5)).toContain('5 sekundi.');
  expect(text(21)).toContain('21 sekundu.');
});
