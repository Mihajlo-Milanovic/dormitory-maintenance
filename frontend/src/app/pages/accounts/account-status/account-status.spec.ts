import { TestBed } from '@angular/core/testing';
import { provideTestTranslations } from '../../../../testing/translations';
import { LanguageService } from '../../../core/language.service';
import { AccountStatus } from './account-status';

test.each([
  ['active', false, ['Active']],
  ['not_activated', true, ['Not activated', 'Email not sent']],
] as const)('%s, email not sent: %s', async (status, emailNotSent, texts) => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  const fixture = TestBed.createComponent(AccountStatus);
  fixture.componentRef.setInput('account', { status, emailNotSent });
  await fixture.whenStable();

  const spans = (fixture.nativeElement as HTMLElement).querySelectorAll('span');
  expect([...spans].map((span) => span.textContent)).toEqual(texts);
});
