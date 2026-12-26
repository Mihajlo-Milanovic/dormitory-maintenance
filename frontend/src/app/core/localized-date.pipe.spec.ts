import { TestBed } from '@angular/core/testing';
import { provideTestTranslations } from '../../testing/translations';
import { LanguageService } from './language.service';
import { LocalizedDatePipe } from './localized-date.pipe';

test('shows a date in the selected language', async () => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations(), LocalizedDatePipe] });
  const language = TestBed.inject(LanguageService);
  const pipe = TestBed.inject(LocalizedDatePipe);
  const date = new Date(2026, 11, 5, 14, 30);

  await language.use('en');
  expect(pipe.transform(date)).toBe('5 Dec 2026');
  expect(pipe.transform(date, 'dateTime')).toContain('14:30');

  await language.use('sr');
  expect(pipe.transform(date.toISOString())).toBe('5. 12. 2026.');

  expect(pipe.transform(null)).toBe('');
});
