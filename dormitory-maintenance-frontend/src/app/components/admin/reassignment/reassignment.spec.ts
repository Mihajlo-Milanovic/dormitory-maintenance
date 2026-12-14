import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Report } from '@models/report/report.model';
import { User } from '@models/user/user.model';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { ReportsActions } from '@store/reports/reports.actions';
import { ReassignmentComponent } from './reassignment.component';

function report(): Report {
  return {
    id: 'r1',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    category: 'plumbing',
    location: 'A-101',
    severity: 'Medium',
    status: 'Waiting',
    studentId: 's1',
    studentName: 'Student One',
    jobs: [],
    attachments: [],
    events: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  };
}

function janitor(): User {
  return {
    id: 'jan-1',
    email: 'janitor@example.test',
    name: 'Janitor One',
    role: 'janitor',
    specializations: ['plumbing'],
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

describe('ReassignmentComponent', () => {
  let fixture: ComponentFixture<ReassignmentComponent>;
  let component: ReassignmentComponent;
  let store: MockStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReassignmentComponent],
      providers: [
        provideMockActions(() => new Subject()),
        provideMockStore({
          initialState: {
            reports: {
              entities: { r1: report() },
              ids: ['r1'],
              selectedReportId: null,
              activeJobId: null,
              listStatus: 'loaded',
              detailStatus: 'init',
              listError: null,
              detailError: null,
              listTotal: 1,
              listPage: 1,
              listPageSize: 20,
              listSort: { by: 'severity', dir: 'desc' },
              listFilters: { reassignable: true },
              creating: false,
              savingIds: [],
              mutationError: null,
              ownerUserId: 'admin-1',
            },
            adminUsers: {
              users: [janitor()],
              loading: false,
              error: null,
              saving: false,
              mutationError: null,
              importResult: null,
            },
          },
        }),
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    fixture = TestBed.createComponent(ReassignmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads both reports and janitor candidates', () => {
    const dispatch = vi.spyOn(store, 'dispatch');

    component.loadData();

    expect(dispatch).toHaveBeenCalledWith(
      ReportsActions.loadReports({
        query: {
          reassignable: true,
          page: 1,
          pageSize: 20,
          sortBy: 'severity',
          sortDir: 'desc',
        },
      }),
    );
    expect(dispatch).toHaveBeenCalledWith(AdminUsersActions.loadUsers());
  });

  it('dispatches severity and reassignment intents for the same report id', () => {
    const dispatch = vi.spyOn(store, 'dispatch');
    const selected = report();
    component.startEditSeverity(selected);
    (component as any).selectedSeverity = 'Critical';
    (component as any).severityComment = 'Escalated';
    component.saveSeverity('r1');

    component.startReassign(selected);
    (component as any).selectedJanitorId = 'jan-1';
    component.confirmReassign('r1');

    expect(dispatch).toHaveBeenCalledWith(
      ReportsActions.updateSeverity({
        id: 'r1',
        severity: 'Critical',
        comment: 'Escalated',
      }),
    );
    expect(dispatch).toHaveBeenCalledWith(
      ReportsActions.reassignReport({ id: 'r1', janitorId: 'jan-1' }),
    );
  });
});
