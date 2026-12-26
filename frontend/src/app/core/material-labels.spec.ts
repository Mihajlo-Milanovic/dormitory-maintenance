import { TestBed } from '@angular/core/testing';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { provideTestTranslations } from '../../testing/translations';
import { LanguageService } from './language.service';
import { MaterialLabels } from './material-labels';

test('the labels follow the selected language', async () => {
  TestBed.configureTestingModule({
    providers: [provideTestTranslations(), { provide: MatPaginatorIntl, useClass: MaterialLabels }],
  });
  const language = TestBed.inject(LanguageService);
  await language.use('en');
  const labels = TestBed.inject(MatPaginatorIntl);

  expect(labels.nextPageLabel).toBe('Next page');
  expect(labels.getRangeLabel(1, 25, 40)).toBe('26–40 of 40');
  expect(labels.getRangeLabel(0, 25, 0)).toBe('0–0 of 0');

  await language.use('sr');

  expect(labels.nextPageLabel).toBe('Sledeća stranica');
  expect(labels.getRangeLabel(0, 25, 40)).toBe('1–25 od 40');
});
