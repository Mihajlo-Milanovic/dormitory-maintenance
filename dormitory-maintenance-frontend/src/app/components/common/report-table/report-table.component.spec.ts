import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Report } from '@models/report/report.model';
import { ReportTableComponent } from './report-table.component';

function report(overrides: Partial<Report> = {}): Report {
  return {
    id: 'r1',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    category: 'plumbing',
    location: 'A-101',
    severity: 'High',
    status: 'Waiting',
    studentId: 's1',
    studentName: 'Student One',
    jobs: [],
    attachments: [],
    events: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('ReportTableComponent', () => {
  let component: ReportTableComponent;
  let fixture: ComponentFixture<ReportTableComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportTableComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReportTableComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('reports', [report()]);
    fixture.componentRef.setInput('total', 42);
    fixture.componentRef.setInput('pageIndex', 1);
    fixture.componentRef.setInput('pageSize', 10);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('renders the server page and paginator length', () => {
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('tr.mat-mdc-row').length).toBe(1);
    expect(element.querySelector('mat-paginator')).toBeTruthy();
    expect(component.total()).toBe(42);
  });

  it('emits page changes with the 0-based page index', () => {
    let emitted: { pageIndex: number; pageSize: number } | undefined;
    component.pageChange.subscribe((event) => (emitted = event));

    component.onPage({ pageIndex: 2, pageSize: 20, length: 42, previousPageIndex: 1 });

    expect(emitted).toEqual({ pageIndex: 2, pageSize: 20 });
  });

  it('emits sort changes and ignores cleared directions', () => {
    const emitted: Array<{ active: string; direction: string }> = [];
    component.sortChange.subscribe((event) => emitted.push(event));

    component.onSortChange({ active: 'severity', direction: 'asc' });
    component.onSortChange({ active: 'severity', direction: '' });

    expect(emitted).toEqual([{ active: 'severity', direction: 'asc' }]);
  });

  it('hides the paginator when there are no results', () => {
    fixture.componentRef.setInput('reports', []);
    fixture.componentRef.setInput('total', 0);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-paginator')).toBeNull();
  });
});
