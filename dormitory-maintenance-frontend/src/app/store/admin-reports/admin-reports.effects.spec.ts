import { TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { AdminReportsEffects } from './admin-reports.effects';
import { AdminReportsActions } from './admin-reports.actions';
import { AdminService } from '@services/admin.service';
import { Report } from '@models/report/report.model';

describe('AdminReportsEffects', () => {
  let actions$: Subject<any>;
  let effects: AdminReportsEffects;
  let adminService: any;
  const report = { id: 'r1', severity: 'Medium' } as Report;

  beforeEach(() => {
    actions$ = new Subject();
    adminService = { getAllReports: vi.fn(), updateSeverity: vi.fn(), reassignReport: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        AdminReportsEffects,
        provideMockActions(() => actions$ as Observable<any>),
        { provide: AdminService, useValue: adminService },
      ],
    });
    effects = TestBed.inject(AdminReportsEffects);
  });

  it('loads reports', () => {
    adminService.getAllReports.mockReturnValue(of([report]));
    const results: any[] = [];
    effects.loadReports$.subscribe((a) => results.push(a));
    actions$.next(AdminReportsActions.loadReports());
    expect(results).toEqual([AdminReportsActions.loadReportsSuccess({ reports: [report] })]);
  });

  it('updates severity', () => {
    adminService.updateSeverity.mockReturnValue(of({ ...report, severity: 'High' }));
    const results: any[] = [];
    effects.updateSeverity$.subscribe((a) => results.push(a));
    actions$.next(
      AdminReportsActions.updateSeverity({ reportId: 'r1', severity: 'High', comment: 'why' }),
    );
    expect(adminService.updateSeverity).toHaveBeenCalledWith('r1', 'High', 'why');
    expect(results[0].type).toBe(AdminReportsActions.updateSeveritySuccess.type);
  });

  it('reassigns report and maps failure', () => {
    adminService.reassignReport.mockReturnValue(of({ ...report, janitorId: 'j1' }));
    const results: any[] = [];
    effects.reassignReport$.subscribe((a) => results.push(a));
    actions$.next(AdminReportsActions.reassignReport({ reportId: 'r1', janitorId: 'j1' }));
    expect(results[0].type).toBe(AdminReportsActions.reassignReportSuccess.type);

    adminService.reassignReport.mockReturnValue(throwError(() => new Error('bad')));
    actions$.next(AdminReportsActions.reassignReport({ reportId: 'r1', janitorId: 'j1' }));
    expect(results[1].type).toBe(AdminReportsActions.reassignReportFailure.type);
  });
});
