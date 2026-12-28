import type { ReportEvent } from '@dormitory/shared';
import { TestPage } from '../../../../testing/page';
import { testEvent } from '../../../../testing/reports';
import { ReportHistory } from './report-history';

async function show(change: Partial<ReportEvent>) {
  const page = await TestPage.open(
    ReportHistory,
    [],
    null,
    {},
    {
      events: [{ ...testEvent, ...change }],
    },
  );
  return { page, text: () => page.text.replace(/\s+/g, ' ').trim() };
}

test('a step says what happened, who did it and when', async () => {
  const { page, text } = await show({ type: 'report_cancelled', comment: 'Works again' });

  expect(text()).toContain('Report cancelled');
  expect(text()).toContain('Works again');
  expect(text()).toContain('Ana Ilić, 28 Dec 2026');

  await page.useLanguage('sr');
  expect(text()).toContain('Prijava je otkazana');
  expect(text()).toContain('Works again');
});

test.each<[Partial<ReportEvent>, string]>([
  [
    { type: 'severity_change', fromSeverity: 'low', toSeverity: 'high' },
    'Severity changed Severity: Low → High',
  ],
  [
    { type: 'report_updated', fromCategory: 'plumbing', toCategory: 'heating' },
    'Report edited Category: Plumbing → Heating',
  ],
  [
    { type: 'job_reassigned', janitor: { firstName: 'Mira', lastName: 'Mirić' } },
    'Job handed over to Mira Mirić',
  ],
  [
    { type: 'job_paused', pauseReason: 'urgent_job' },
    'Paused because the janitor was assigned to an urgent repair.',
  ],
  [
    { type: 'time_estimate_updated', estimate: { value: 1, unit: 'days' } },
    'Estimated time changed 1 day',
  ],
  [
    { type: 'supply_updated', supplyStatus: 'ordered', expectedAt: '2027-01-05' },
    'Supply request changed Ordered Expected on 5 Jan 2027',
  ],
])('%j is shown as "%s"', async (change, expected) => {
  const { page } = await show(change);

  // Without spaces, because there are none between the elements.
  const text = page.text.replace(/\s+/g, '');
  expect(text.slice(0, text.indexOf('AnaIlić'))).toBe(expected.replace(/ /g, ''));
});
