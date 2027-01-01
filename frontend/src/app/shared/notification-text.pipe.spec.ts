import { TestBed } from '@angular/core/testing';
import type { NotificationContent } from '@dormitory/shared';
import { provideTestTranslations } from '../../testing/translations';
import { LanguageService } from '../core/language.service';
import { NotificationTextPipe } from './notification-text.pipe';

const about = { reportId: '20', title: 'Leaking {tap}' };

let pipe: NotificationTextPipe;

beforeEach(async () => {
  TestBed.configureTestingModule({ providers: [provideTestTranslations()] });
  await TestBed.inject(LanguageService).use('en');
  pipe = TestBed.runInInjectionContext(() => new NotificationTextPipe());
});

test.each<[NotificationContent, string]>([
  [
    { type: 'report_created', payload: { ...about, category: 'plumbing', severity: 'high' } },
    'New report: “Leaking {tap}”. Category: Plumbing. Severity: High.',
  ],
  [
    { type: 'report_status_changed', payload: { ...about, status: 'in_progress' } },
    'Your report “Leaking {tap}” has a new status: Repair in progress.',
  ],
  [
    { type: 'report_severity_changed', payload: { ...about, from: 'medium', to: 'high' } },
    'The severity of your report “Leaking {tap}” was changed: Medium → High.',
  ],
  [
    { type: 'report_category_changed', payload: { ...about, from: 'heating', to: 'plumbing' } },
    'The category of your report “Leaking {tap}” was changed: Heating → Plumbing.',
  ],
  [{ type: 'job_assigned', payload: about }, 'You were assigned the job “Leaking {tap}”.'],
  [
    {
      type: 'supplies_updated',
      payload: { ...about, status: 'ordered', expectedAt: '2026-12-30' },
    },
    'Supplies for “Leaking {tap}”: Ordered. Expected on 30 Dec 2026',
  ],
  [
    { type: 'supplies_updated', payload: { ...about, status: 'delivered', expectedAt: null } },
    'Supplies for “Leaking {tap}”: Delivered',
  ],
])('writes the text of %j', (content, text) => {
  expect(pipe.transform(content)).toBe(text);
});

test('follows the selected language', async () => {
  await TestBed.inject(LanguageService).use('sr');
  const payload = { ...about, category: 'plumbing', severity: 'high' } as const;

  expect(pipe.transform({ type: 'report_created', payload })).toBe(
    'Nova prijava: „Leaking {tap}“. Kategorija: Vodovod. Hitnost: Visoka.',
  );
});
