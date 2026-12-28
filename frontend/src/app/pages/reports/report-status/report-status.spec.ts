import { TestBed } from '@angular/core/testing';
import { provideTestTranslations } from '../../../../testing/translations';
import { LanguageService } from '../../../core/language.service';
import { ReportStatus } from './report-status';

test.each([
  ['in_progress', 'Repair in progress'],
  ['cancelled', 'Cancelled'],
] as const)('%s is shown as "%s"', async (status, text) => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(ReportStatus);
  fixture.componentRef.setInput('status', status);
  await fixture.whenStable();

  const span = (fixture.nativeElement as HTMLElement).querySelector('span');
  expect(span?.textContent).toBe(text);
  expect(span?.className).toBe(status);
});
