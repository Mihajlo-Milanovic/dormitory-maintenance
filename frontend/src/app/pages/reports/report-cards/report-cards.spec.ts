import { TestPage } from '../../../../testing/page';
import { testReport } from '../../../../testing/reports';
import { ReportCards } from './report-cards';

test('a card has everything needed to recognise a report', async () => {
  const reports = [testReport, { ...testReport, id: '21', title: 'Cold radiator' }];
  const page = await TestPage.open(ReportCards, [], null, {}, { reports });

  expect(page.controls).toEqual(['Leaking tap', 'Cold radiator']);
  for (const text of ['Waiting', 'Room 204', 'Plumbing', 'Medium', 'Ana Ilić, 28 Dec 2026']) {
    expect(page.text.replace(/\s+/g, ' ')).toContain(text);
  }
});
